"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { validateVin } from "@/lib/vin";

const VinScanner = dynamic(() => import("@/components/VinScanner"), { ssr: false });

interface DecodedVehicle {
  vin: string;
  year?: string;
  make?: string;
  model?: string;
  trim?: string;
  engine?: string;
  driveType?: string;
  bodyClass?: string;
  vehicleType?: string;
  decodeWarning?: string;
}

interface Customer {
  id: string;
  givenName?: string;
  familyName?: string;
  phoneNumber?: string;
  vehicles: { vin: string; year?: string; make?: string; model?: string }[];
}

export default function Home() {
  const [vinInput, setVinInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [vinError, setVinError] = useState("");
  const [decoding, setDecoding] = useState(false);
  const [vehicle, setVehicle] = useState<DecodedVehicle | null>(null);

  const [phoneInput, setPhoneInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [customerError, setCustomerError] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [newFirst, setNewFirst] = useState("");
  const [newLast, setNewLast] = useState("");
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  const decodeVin = useCallback(async (rawVin: string) => {
    setVinError("");
    setVehicle(null);
    setSaved(false);
    setSelectedCustomer(null);
    setCustomers(null);

    const { valid, reason, normalized } = validateVin(rawVin);
    if (!valid) {
      setVinError(reason || "Invalid VIN");
      return;
    }
    setVinInput(normalized);
    setDecoding(true);
    try {
      const res = await fetch(`/api/vin/${normalized}`);
      const data = await res.json();
      if (!res.ok) {
        setVinError(data.error || "Couldn't decode this VIN");
        return;
      }
      setVehicle(data);
    } catch {
      setVinError("Network error decoding VIN");
    } finally {
      setDecoding(false);
    }
  }, []);

  const onScanDetected = useCallback(
    (text: string) => {
      setScanning(false);
      decodeVin(text);
    },
    [decodeVin]
  );

  async function searchCustomer(e: React.FormEvent) {
    e.preventDefault();
    setCustomerError("");
    setCustomers(null);
    setSelectedCustomer(null);
    setSaved(false);
    setSearching(true);
    try {
      const res = await fetch(`/api/customers/search?phone=${encodeURIComponent(phoneInput)}`);
      const data = await res.json();
      if (!res.ok) {
        setCustomerError(data.error || "Search failed");
        return;
      }
      setCustomers(data.customers);
      if (data.customers.length === 1) setSelectedCustomer(data.customers[0]);
    } catch {
      setCustomerError("Network error searching customers");
    } finally {
      setSearching(false);
    }
  }

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    setCustomerError("");
    setCreatingCustomer(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ givenName: newFirst, familyName: newLast, phoneNumber: phoneInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCustomerError(data.error || "Couldn't create customer");
        return;
      }
      setSelectedCustomer(data.customer);
      setCustomers(null);
    } catch {
      setCustomerError("Network error creating customer");
    } finally {
      setCreatingCustomer(false);
    }
  }

  async function saveVehicle() {
    if (!selectedCustomer || !vehicle) return;
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: selectedCustomer.id, vehicle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Couldn't save vehicle");
        return;
      }
      setSaved(true);
      setSelectedCustomer({ ...selectedCustomer, vehicles: data.vehicles });
    } catch {
      setSaveError("Network error saving vehicle");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main>
      <h1>VIN Scan &amp; Lookup</h1>
      <p className="subtitle">Square Auto Repair — scan or type a VIN, then attach it to a Square customer.</p>

      <section className="card">
        <h2><span className="step-label">1</span>Vehicle</h2>

        {!scanning && (
          <div className="row">
            <input
              type="text"
              placeholder="17-character VIN"
              value={vinInput}
              maxLength={17}
              onChange={(e) => setVinInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && decodeVin(vinInput)}
            />
            <button type="button" onClick={() => decodeVin(vinInput)} disabled={decoding}>
              {decoding ? "Decoding…" : "Decode"}
            </button>
          </div>
        )}

        {!scanning && (
          <button type="button" className="secondary block" style={{ marginTop: 10 }} onClick={() => setScanning(true)}>
            📷 Scan barcode instead
          </button>
        )}

        {scanning && <VinScanner onDetected={onScanDetected} onClose={() => setScanning(false)} />}

        {vinError && <p className="error">{vinError}</p>}

        {vehicle && (
          <>
            <div className="vin-badge">{vehicle.vin}</div>
            {vehicle.decodeWarning && <p className="error">Heads up: {vehicle.decodeWarning}</p>}
            <dl className="vehicle-spec">
              <dt>Year</dt>
              <dd>{vehicle.year || "—"}</dd>
              <dt>Make</dt>
              <dd>{vehicle.make || "—"}</dd>
              <dt>Model</dt>
              <dd>{vehicle.model || "—"}</dd>
              {vehicle.trim && (
                <>
                  <dt>Trim</dt>
                  <dd>{vehicle.trim}</dd>
                </>
              )}
              <dt>Engine</dt>
              <dd>{vehicle.engine || "—"}</dd>
              <dt>Drive</dt>
              <dd>{vehicle.driveType || "—"}</dd>
              <dt>Body</dt>
              <dd>{vehicle.bodyClass || "—"}</dd>
            </dl>
          </>
        )}
      </section>

      {vehicle && (
        <section className="card">
          <h2><span className="step-label">2</span>Customer</h2>
          <form className="row" onSubmit={searchCustomer}>
            <input
              type="tel"
              placeholder="Customer phone number"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
            />
            <button type="submit" disabled={searching}>
              {searching ? "Searching…" : "Find"}
            </button>
          </form>
          {customerError && <p className="error">{customerError}</p>}

          {customers && customers.length > 0 && (
            <div style={{ marginTop: 12 }}>
              {customers.map((c) => (
                <div key={c.id} className="customer-item">
                  <div>
                    <strong>
                      {c.givenName} {c.familyName}
                    </strong>
                    <div className="muted">
                      {c.phoneNumber} · {c.vehicles.length} vehicle{c.vehicles.length === 1 ? "" : "s"} on file
                    </div>
                  </div>
                  <button type="button" className="secondary" onClick={() => setSelectedCustomer(c)}>
                    Select
                  </button>
                </div>
              ))}
            </div>
          )}

          {customers && customers.length === 0 && !selectedCustomer && (
            <div style={{ marginTop: 12 }}>
              <p className="muted">No customer found with that number. Add one:</p>
              <form onSubmit={createCustomer}>
                <div className="row" style={{ marginBottom: 8 }}>
                  <input type="text" placeholder="First name" value={newFirst} onChange={(e) => setNewFirst(e.target.value)} />
                  <input type="text" placeholder="Last name" value={newLast} onChange={(e) => setNewLast(e.target.value)} />
                </div>
                <button type="submit" className="block" disabled={creatingCustomer}>
                  {creatingCustomer ? "Creating…" : "Create Square customer"}
                </button>
              </form>
            </div>
          )}

          {selectedCustomer && (
            <div className="success" style={{ marginTop: 12 }}>
              Selected: {selectedCustomer.givenName} {selectedCustomer.familyName} ({selectedCustomer.phoneNumber})
            </div>
          )}
        </section>
      )}

      {vehicle && selectedCustomer && (
        <section className="card">
          <h2><span className="step-label">3</span>Save</h2>
          <button type="button" className="block" onClick={saveVehicle} disabled={saving || saved}>
            {saved ? "✓ Saved to customer" : saving ? "Saving…" : `Attach ${vehicle.year || ""} ${vehicle.make || ""} ${vehicle.model || ""} to this customer`}
          </button>
          {saveError && <p className="error">{saveError}</p>}
          {saved && (
            <p className="muted" style={{ marginTop: 8 }}>
              {selectedCustomer.givenName} now has {selectedCustomer.vehicles.length} vehicle
              {selectedCustomer.vehicles.length === 1 ? "" : "s"} on file in Square.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
