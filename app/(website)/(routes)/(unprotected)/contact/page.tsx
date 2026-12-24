import React from "react";
import Header1 from "@/components/Header1";
import { getStations } from "@/context/actions";
import type { Station } from "@/context/StationsContext";

type Grouped = { state: string; stations: Station[] };

function groupByState(stations: Station[]): Grouped[] {
  const map = new Map<string, Station[]>();
  for (const s of stations) {
    const key = s.state?.name?.trim() || "Other";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([state, list]) => ({ state, stations: list }));
}

export default async function ContactPage() {
  const result = await getStations();
  const all: Station[] = result.success && Array.isArray(result.data) ? result.data : [];
  const active = all.filter((s) => s.is_active);
  const groups = groupByState(active);

  return (
    <main>
      <Header1 title="Contact us" />
      <div className="container text-center my-10 mx-auto">
        <h3 className="font-semibold text-2xl mb-5 font-body">Head Office</h3>
        <p className="mb-5">
          Email:{" "}
          <a href="mailto:customerservice@firstlinelogistics.ng">
            customerservice@firstlinelogistics.ng
          </a>
        </p>
      </div>

      {groups.length === 0 ? (
        <div className="container mx-auto text-center my-10">
          <p className="text-muted-foreground">No stations available right now.</p>
        </div>
      ) : (
        groups.map((group) => (
          <div
            key={group.state}
            className="container p-5 flex flex-wrap rounded md:p-10 bg-white mb-10 mx-auto"
          >
            <div className="w-full md:w-1/4">
              <h3 className="font-semibold text-2xl mb-10">{group.state}</h3>
            </div>
            <div className="w-full flex flex-wrap md:w-3/4">
              {group.stations.map((station) => (
                <div key={station.id} className="w-full md:w-1/2 px-2">
                  <p className="font-medium text-primary text-lg mb-3">
                    {station.name}
                  </p>
                  <p className="text-sm mb-10">
                    {station.address}
                    {station.city?.name ? `, ${station.city.name}` : ""}
                    <br />
                    {station.phone && (
                      <>
                        <a className="mr-2" href={`tel:${station.phone}`}>
                          {station.phone}
                        </a>
                        <br />
                      </>
                    )}
                    {station.email && (
                      <a href={`mailto:${station.email}`}>{station.email}</a>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </main>
  );
}
