//! Mengirim data ke printer tanpa driver dari pabriknya.
//!
//! Printer USB dibuka langsung lewat `usbprint.sys` bawaan Windows. Bluetooth dan kabel serial tampil
//! sebagai port COM. Printer LAN menerima data mentah di port 9100. Printer yang sudah terpasang di
//! Windows juga bisa dipakai, dengan data mentah yang melewati drivernya.

use std::{
    net::{IpAddr, SocketAddr},
    time::Duration,
};

use serde::{Deserialize, Serialize};
use tokio::{io::AsyncWriteExt, net::TcpStream, time::timeout};

/// Batas menunggu printer menerima satu potongan data.
const PATIENCE: Duration = Duration::from_secs(8);
const NOT_FOUND: &str =
    "Printer tidak ditemukan. Periksa kabelnya dan pastikan printernya menyala.";
const STUCK: &str =
    "Printer tidak menerima data. Periksa kertasnya, tutupnya, dan pastikan printernya menyala.";

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Usb,
    Serial,
    Network,
    Windows,
}

#[derive(Debug, Serialize)]
pub struct Device {
    pub kind: Kind,
    pub target: String,
    pub name: String,
}

pub async fn devices() -> Vec<Device> {
    tokio::task::spawn_blocking(system::devices)
        .await
        .unwrap_or_default()
}

pub async fn send(kind: Kind, target: &str, bytes: Vec<u8>) -> Result<(), &'static str> {
    if kind == Kind::Network {
        let address = network_address(target).ok_or("Alamat printer tidak valid.")?;
        return match timeout(PATIENCE, send_tcp(address, &bytes)).await {
            Ok(Ok(())) => Ok(()),
            Ok(Err(error)) => {
                tracing::warn!(%error, "printer jaringan gagal");
                Err(NOT_FOUND)
            }
            Err(_) => Err(STUCK),
        };
    }
    let target = target.to_owned();
    tokio::task::spawn_blocking(move || system::send(kind, &target, &bytes))
        .await
        .unwrap_or(Err(STUCK))
}

async fn send_tcp(address: SocketAddr, bytes: &[u8]) -> std::io::Result<()> {
    let mut stream = TcpStream::connect(address).await?;
    stream.write_all(bytes).await?;
    stream.shutdown().await
}

/// Hanya alamat di jaringan toko, supaya struk tidak bisa dikirim ke internet. Port bawaannya 9100.
pub fn network_address(target: &str) -> Option<SocketAddr> {
    let address = target
        .parse::<SocketAddr>()
        .or_else(|_| target.parse::<IpAddr>().map(|ip| SocketAddr::new(ip, 9100)))
        .ok()?;
    let local = match address.ip() {
        IpAddr::V4(ip) => ip.is_private() || ip.is_link_local() || ip.is_loopback(),
        IpAddr::V6(_) => false,
    };
    (local && address.port() != 0).then_some(address)
}

#[cfg(not(windows))]
mod system {
    use super::{Device, Kind, NOT_FOUND};

    pub fn devices() -> Vec<Device> {
        Vec::new()
    }

    pub fn send(_: Kind, _: &str, _: &[u8]) -> Result<(), &'static str> {
        Err(NOT_FOUND)
    }
}

#[cfg(windows)]
mod system {
    use std::{ptr, time::Duration};

    use windows_sys::{
        Win32::{
            Devices::{
                Communication::{
                    COMMTIMEOUTS, DCB, GetCommState, NOPARITY, ONESTOPBIT, SetCommState,
                    SetCommTimeouts,
                },
                DeviceAndDriverInstallation::{
                    CM_GET_DEVICE_INTERFACE_LIST_PRESENT, CM_Get_Device_Interface_List_SizeW,
                    CM_Get_Device_Interface_ListW, CR_SUCCESS,
                },
            },
            Foundation::{
                CloseHandle, ERROR_ACCESS_DENIED, ERROR_IO_PENDING, ERROR_SHARING_VIOLATION,
                GENERIC_READ, GENERIC_WRITE, GetLastError, HANDLE, INVALID_HANDLE_VALUE,
            },
            Graphics::Printing::{
                ClosePrinter, DOC_INFO_1W, EndDocPrinter, EndPagePrinter, EnumPrintersW,
                OpenPrinterW, PRINTER_ENUM_CONNECTIONS, PRINTER_ENUM_LOCAL, PRINTER_HANDLE,
                PRINTER_INFO_2W, StartDocPrinterW, StartPagePrinter, WritePrinter,
            },
            Storage::FileSystem::{
                CreateFileW, FILE_FLAG_OVERLAPPED, FILE_SHARE_READ, FILE_SHARE_WRITE,
                OPEN_EXISTING, QueryDosDeviceW, WriteFile,
            },
            System::{
                IO::{CancelIoEx, GetOverlappedResult, GetOverlappedResultEx, OVERLAPPED},
                Threading::CreateEventW,
            },
        },
        core::GUID,
    };

    use super::{Device, Kind, NOT_FOUND, PATIENCE, STUCK};

    /// `GUID_DEVINTERFACE_USBPRINT`: semua printer USB yang sedang tercolok.
    const USB_PRINTERS: GUID = GUID::from_u128(0x28d78fad_5a12_11d1_ae5b_0000f803a8c2);
    const BUSY: &str = "Printer sedang dipakai program lain. Tunggu sebentar lalu coba lagi.";

    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain([0]).collect()
    }

    /// Daftar teks yang masing-masing diakhiri nol.
    fn split(buffer: &[u16]) -> Vec<String> {
        buffer
            .split(|unit| *unit == 0)
            .filter(|text| !text.is_empty())
            .map(String::from_utf16_lossy)
            .collect()
    }

    pub fn devices() -> Vec<Device> {
        let usb = usb_paths().into_iter().filter_map(|path| {
            let target = usb_id(&path)?;
            let name = format!(
                "Printer USB {}",
                target.replace("vid_", "").replace("&pid_", ":")
            );
            Some(Device {
                kind: Kind::Usb,
                target,
                name,
            })
        });
        let queues = queues().into_iter().map(|name| Device {
            kind: Kind::Windows,
            target: name.clone(),
            name,
        });
        let ports = serial_ports().into_iter().map(|port| Device {
            kind: Kind::Serial,
            name: format!("Bluetooth atau kabel serial di {port}"),
            target: port,
        });
        usb.chain(queues).chain(ports).collect()
    }

    pub fn send(kind: Kind, target: &str, bytes: &[u8]) -> Result<(), &'static str> {
        match kind {
            // Dicari menurut tipe printernya, jadi boleh pindah colokan.
            Kind::Usb => {
                let path = usb_paths()
                    .into_iter()
                    .find(|path| usb_id(path).as_deref() == Some(target))
                    .ok_or(NOT_FOUND)?;
                write(&path, false, bytes, PATIENCE)
            }
            Kind::Serial => write(&format!(r"\\.\{target}"), true, bytes, PATIENCE),
            Kind::Windows => spool(target, bytes),
            Kind::Network => Err(NOT_FOUND),
        }
    }

    fn usb_paths() -> Vec<String> {
        let mut length = 0;
        // SAFETY: panjang dan penyangga berasal dari pemanggilan yang sama, dan GUID berumur statis.
        unsafe {
            let found = CM_Get_Device_Interface_List_SizeW(
                &mut length,
                &USB_PRINTERS,
                ptr::null(),
                CM_GET_DEVICE_INTERFACE_LIST_PRESENT,
            );
            if found != CR_SUCCESS || length == 0 {
                return Vec::new();
            }
            let mut buffer = vec![0u16; length as usize];
            let read = CM_Get_Device_Interface_ListW(
                &USB_PRINTERS,
                ptr::null(),
                buffer.as_mut_ptr(),
                length,
                CM_GET_DEVICE_INTERFACE_LIST_PRESENT,
            );
            if read == CR_SUCCESS {
                split(&buffer)
            } else {
                Vec::new()
            }
        }
    }

    /// Bagian `vid_xxxx&pid_xxxx` dari alamat perangkat.
    fn usb_id(path: &str) -> Option<String> {
        let path = path.to_ascii_lowercase();
        let start = path.find("vid_")?;
        path.get(start..start + "vid_0000&pid_0000".len())
            .map(str::to_owned)
    }

    fn serial_ports() -> Vec<String> {
        let mut buffer = vec![0u16; 65_536];
        // SAFETY: panjang yang dikirim adalah panjang penyangganya.
        let length =
            unsafe { QueryDosDeviceW(ptr::null(), buffer.as_mut_ptr(), buffer.len() as u32) };
        let mut ports: Vec<u32> = split(&buffer[..length as usize])
            .iter()
            .filter_map(|name| name.strip_prefix("COM")?.parse().ok())
            .collect();
        ports.sort_unstable();
        ports.iter().map(|port| format!("COM{port}")).collect()
    }

    /// Printer yang terpasang di Windows, tanpa printer semu seperti PDF, OneNote, dan Fax.
    fn queues() -> Vec<String> {
        const VIRTUAL: [&str; 7] = [
            "PORTPROMPT:",
            "NUL:",
            "SHRFAX:",
            "FILE:",
            "MICROSOFT.",
            "AD_PORT",
            "XPSPORT:",
        ];
        let flags = PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS;
        let (mut size, mut count) = (0, 0);
        // SAFETY: penyangga berisi `count` struktur yang penunjuknya mengarah ke penyangga itu sendiri.
        // Penyangga u64 memenuhi perataan struktur tersebut.
        unsafe {
            EnumPrintersW(
                flags,
                ptr::null(),
                2,
                ptr::null_mut(),
                0,
                &mut size,
                &mut count,
            );
            let mut buffer = vec![0u64; (size as usize).div_ceil(8)];
            let found = EnumPrintersW(
                flags,
                ptr::null(),
                2,
                buffer.as_mut_ptr().cast(),
                size,
                &mut size,
                &mut count,
            );
            if found == 0 || count == 0 {
                return Vec::new();
            }
            std::slice::from_raw_parts(buffer.as_ptr().cast::<PRINTER_INFO_2W>(), count as usize)
                .iter()
                .filter(|printer| {
                    let port = read_wide(printer.pPortName).to_uppercase();
                    !VIRTUAL.iter().any(|name| port.starts_with(name))
                })
                .map(|printer| read_wide(printer.pPrinterName))
                .collect()
        }
    }

    /// # Safety
    /// `text` harus kosong atau menunjuk ke teks yang diakhiri nol.
    unsafe fn read_wide(text: *const u16) -> String {
        if text.is_null() {
            return String::new();
        }
        // SAFETY: dijamin pemanggil.
        unsafe {
            let length = (0..).take_while(|index| *text.add(*index) != 0).count();
            String::from_utf16_lossy(std::slice::from_raw_parts(text, length))
        }
    }

    /// Pegangan Windows yang selalu ditutup, juga saat gagal di tengah.
    struct Handle(HANDLE);

    impl Drop for Handle {
        fn drop(&mut self) {
            // SAFETY: pegangan ini milik struktur ini dan hanya ditutup sekali.
            unsafe { CloseHandle(self.0) };
        }
    }

    fn write(
        path: &str,
        serial: bool,
        bytes: &[u8],
        patience: Duration,
    ) -> Result<(), &'static str> {
        // SAFETY: semua penunjuk mengarah ke nilai lokal yang hidup selama pemanggilan. Setiap
        // penulisan ditunggu sampai selesai atau benar-benar batal sebelum `overlapped` dilepas.
        unsafe {
            let share = if serial {
                0
            } else {
                FILE_SHARE_READ | FILE_SHARE_WRITE
            };
            let access = if serial {
                GENERIC_READ | GENERIC_WRITE
            } else {
                GENERIC_WRITE
            };
            let handle = CreateFileW(
                wide(path).as_ptr(),
                access,
                share,
                ptr::null(),
                OPEN_EXISTING,
                FILE_FLAG_OVERLAPPED,
                ptr::null_mut(),
            );
            if handle == INVALID_HANDLE_VALUE {
                let error = GetLastError();
                tracing::warn!(error, "printer tidak bisa dibuka");
                return Err(match error {
                    ERROR_ACCESS_DENIED | ERROR_SHARING_VIOLATION => BUSY,
                    _ => NOT_FOUND,
                });
            }
            let handle = Handle(handle);
            if serial {
                set_up_serial(handle.0)?;
            }
            let event = CreateEventW(ptr::null(), 1, 0, ptr::null());
            if event.is_null() {
                return Err(STUCK);
            }
            let event = Handle(event);
            let mut offset = 0;
            while offset < bytes.len() {
                let chunk = &bytes[offset..bytes.len().min(offset + 1024)];
                let mut overlapped: OVERLAPPED = std::mem::zeroed();
                overlapped.hEvent = event.0;
                overlapped.Anonymous.Anonymous.Offset = offset as u32;
                let started = WriteFile(
                    handle.0,
                    chunk.as_ptr(),
                    chunk.len() as u32,
                    ptr::null_mut(),
                    &mut overlapped,
                );
                if started == 0 && GetLastError() != ERROR_IO_PENDING {
                    tracing::warn!(error = GetLastError(), "printer menolak data");
                    return Err(STUCK);
                }
                let mut written = 0;
                let wait = patience.as_millis() as u32;
                if GetOverlappedResultEx(handle.0, &overlapped, &mut written, wait, 0) == 0 {
                    tracing::warn!(error = GetLastError(), "printer tidak menjawab");
                    CancelIoEx(handle.0, &overlapped);
                    GetOverlappedResult(handle.0, &overlapped, &mut written, 1);
                    return Err(STUCK);
                }
                if written == 0 {
                    return Err(STUCK);
                }
                offset += written as usize;
            }
            Ok(())
        }
    }

    /// 9600 8N1, bawaan kebanyakan printer serial. Bluetooth mengabaikan kecepatannya.
    ///
    /// # Safety
    /// `handle` harus port COM yang terbuka.
    unsafe fn set_up_serial(handle: HANDLE) -> Result<(), &'static str> {
        // SAFETY: dijamin pemanggil; struktur lokal hidup selama pemanggilan.
        unsafe {
            let mut settings: DCB = std::mem::zeroed();
            settings.DCBlength = size_of::<DCB>() as u32;
            if GetCommState(handle, &mut settings) == 0 {
                return Err(NOT_FOUND);
            }
            settings.BaudRate = 9600;
            settings.ByteSize = 8;
            settings.Parity = NOPARITY;
            settings.StopBits = ONESTOPBIT;
            // Sebagian port Bluetooth menolak pengaturan ini, tetapi tetap bisa mencetak.
            SetCommState(handle, &settings);
            SetCommTimeouts(handle, &std::mem::zeroed::<COMMTIMEOUTS>());
        }
        Ok(())
    }

    /// Data mentah lewat antrean cetak Windows, tanpa diolah drivernya.
    fn spool(printer: &str, bytes: &[u8]) -> Result<(), &'static str> {
        let (mut title, mut raw) = (wide("Struk"), wide("RAW"));
        let document = DOC_INFO_1W {
            pDocName: title.as_mut_ptr(),
            pOutputFile: ptr::null_mut(),
            pDatatype: raw.as_mut_ptr(),
        };
        // SAFETY: semua penunjuk mengarah ke nilai lokal yang hidup selama pemanggilan.
        unsafe {
            let mut handle = PRINTER_HANDLE::default();
            if OpenPrinterW(wide(printer).as_ptr(), &mut handle, ptr::null()) == 0 {
                return Err(NOT_FOUND);
            }
            let mut written = 0;
            let sent = StartDocPrinterW(handle, 1, &document) != 0 && {
                let page = StartPagePrinter(handle) != 0
                    && WritePrinter(
                        handle,
                        bytes.as_ptr().cast(),
                        bytes.len() as u32,
                        &mut written,
                    ) != 0
                    && EndPagePrinter(handle) != 0;
                EndDocPrinter(handle) != 0 && page
            };
            if !sent {
                tracing::warn!(error = GetLastError(), "antrean cetak menolak struk");
            }
            ClosePrinter(handle);
            if sent && written as usize == bytes.len() {
                Ok(())
            } else {
                Err(STUCK)
            }
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn bytes_arrive_complete_and_in_order() {
            let path = std::env::temp_dir().join(format!("scm-cetak-{}.bin", std::process::id()));
            std::fs::write(&path, b"").unwrap();
            let bytes: Vec<u8> = (0..5000u32).map(|n| (n % 251) as u8).collect();
            write(path.to_str().unwrap(), false, &bytes, PATIENCE).unwrap();
            assert_eq!(std::fs::read(&path).unwrap(), bytes);
            std::fs::remove_file(path).unwrap();
        }

        /// Pipa yang tidak pernah dibaca bertingkah seperti printer yang kehabisan kertas.
        #[tokio::test]
        async fn a_stuck_printer_is_given_up() {
            let name = format!(r"\\.\pipe\scm-cetak-{}", std::process::id());
            let _server = tokio::net::windows::named_pipe::ServerOptions::new()
                .in_buffer_size(512)
                .create(&name)
                .unwrap();
            let result = tokio::task::spawn_blocking(move || {
                write(&name, false, &[b'x'; 9000], Duration::from_millis(300))
            });
            assert_eq!(result.await.unwrap(), Err(STUCK));
        }

        #[test]
        fn missing_printers_are_reported() {
            assert_eq!(send(Kind::Usb, "vid_ffff&pid_ffff", b"x"), Err(NOT_FOUND));
            assert_eq!(send(Kind::Serial, "COM255", b"x"), Err(NOT_FOUND));
            assert_eq!(send(Kind::Windows, "Tidak ada", b"x"), Err(NOT_FOUND));
        }

        #[test]
        fn usb_printers_are_recognised_by_type() {
            let path =
                r"\\?\usb#VID_0416&PID_5011#5&2a1b&0&3#{28d78fad-5a12-11d1-ae5b-0000f803a8c2}";
            assert_eq!(usb_id(path).as_deref(), Some("vid_0416&pid_5011"));
            assert_eq!(usb_id(r"\\?\usb#lain"), None);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_shop_network_addresses_are_accepted() {
        for (target, port) in [("192.168.1.50", 9100), ("10.0.0.7:9101", 9101)] {
            assert_eq!(network_address(target).unwrap().port(), port);
        }
        for target in [
            "8.8.8.8",
            "printer.example.com",
            "192.168.1.50:0",
            "",
            "::1",
        ] {
            assert!(network_address(target).is_none(), "{target}");
        }
    }
}
