import type { Field } from "@/components/form-dialog";

export const customerFields: Field[] = [
  { name: "name", label: "Nama", required: true, maxLength: 255 },
  { name: "phone", label: "Telepon", type: "tel", maxLength: 20 },
  { name: "address", label: "Alamat", type: "textarea", maxLength: 500 },
];

export const vehicleFields: Field[] = [
  { name: "plate_number", label: "Plat nomor", required: true, maxLength: 20 },
  { name: "brand", label: "Merek", required: true, maxLength: 100 },
  { name: "model", label: "Model", required: true, maxLength: 100 },
  { name: "year", label: "Tahun", type: "number" },
  { name: "color", label: "Warna", maxLength: 50 },
  { name: "notes", label: "Catatan", type: "textarea", maxLength: 500 },
];
