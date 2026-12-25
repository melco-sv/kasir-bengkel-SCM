"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/dialog";
import { Alert, Labeled } from "@/components/ui";
import { updateCart } from "@/lib/carts";
import { errorMessage, send } from "@/lib/send";
import type { Customer, CustomerDetail, Page, Vehicle } from "@/lib/types";

export function CustomerDialog({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState<Customer[]>();
  const [vehicles, setVehicles] = useState<{ customer: { id: number; name: string }; list: Vehicle[] }>();
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await send<Page<Customer>>("GET", `/customers?${new URLSearchParams({ search })}`);
        if (!ignore) {
          setCustomers(data.items);
          setError(undefined);
        }
      } catch (problem) {
        if (!ignore) setError(errorMessage(problem));
      }
    }, 250);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [search]);

  function choose(customer: { id: number; name: string } | null, vehicle: Vehicle | null = null) {
    updateCart(() => ({ customer, vehicle: vehicle && { id: vehicle.id, plate: vehicle.plate_number } }));
    onClose();
  }

  async function pick({ id, name, vehicles: count }: Customer) {
    if (count === 0) return choose({ id, name });
    try {
      const { data } = await send<CustomerDetail>("GET", `/customers/${id}`);
      setVehicles({ customer: { id, name }, list: data.vehicle_list });
    } catch (problem) {
      setError(errorMessage(problem));
    }
  }

  async function create(form: FormData) {
    setPending(true);
    setError(undefined);
    try {
      const name = String(form.get("name")).trim();
      const { data } = await send<{ id: number }>("POST", "/customers", { name, phone: form.get("phone") });
      choose({ id: data.id, name });
    } catch (problem) {
      setError(errorMessage(problem));
      setPending(false);
    }
  }

  if (vehicles) {
    return (
      <Dialog title={`Kendaraan ${vehicles.customer.name}`} onClose={onClose}>
        <ul className="space-y-2">
          {vehicles.list.map((vehicle) => (
            <li key={vehicle.id}>
              <button type="button" className="btn btn-secondary w-full justify-between" onClick={() => choose(vehicles.customer, vehicle)}>
                <span>{vehicle.plate_number}</span>
                <span className="font-normal text-gray-600">
                  {vehicle.brand} {vehicle.model}
                </span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="btn btn-ghost w-full" onClick={() => choose(vehicles.customer)}>
              Tanpa kendaraan
            </button>
          </li>
        </ul>
      </Dialog>
    );
  }

  return (
    <Dialog title={isNew ? "Pelanggan baru" : "Pilih pelanggan"} onClose={onClose}>
      <div className="space-y-4">
        {isNew ? (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void create(new FormData(event.currentTarget));
            }}
          >
            <Labeled label="Nama">
              <input className="field" name="name" required maxLength={255} autoComplete="off" defaultValue={search} />
            </Labeled>
            <Labeled label="Telepon (boleh kosong)">
              <input className="field" type="tel" name="phone" maxLength={20} autoComplete="off" />
            </Labeled>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setIsNew(false)}>
                Kembali
              </button>
              <button className="btn btn-primary flex-1" disabled={pending}>
                {pending ? "Menyimpan…" : "Simpan dan pilih"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <input
              className="field"
              type="search"
              data-autofocus
              autoComplete="off"
              aria-label="Cari nama atau telepon"
              placeholder="Cari nama atau telepon"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <ul className="max-h-72 divide-y divide-gray-100 overflow-y-auto">
              {customers?.length === 0 && <li className="py-4 text-center text-gray-600">Tidak ada yang cocok.</li>}
              {customers?.map((customer) => (
                <li key={customer.id}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-2 text-left hover:bg-blue-50"
                    onClick={() => pick(customer)}
                  >
                    <span className="font-medium">{customer.name}</span>
                    <span className="text-sm text-gray-600">{customer.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => choose(null)}>
                Umum
              </button>
              <button type="button" className="btn btn-primary flex-1" onClick={() => setIsNew(true)}>
                Pelanggan baru
              </button>
            </div>
          </>
        )}
        {error && <Alert>{error}</Alert>}
      </div>
    </Dialog>
  );
}
