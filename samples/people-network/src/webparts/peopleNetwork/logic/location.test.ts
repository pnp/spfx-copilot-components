import { resolveLocation } from "./location";
import { locationUnknown, type IColleague, unknownLocation } from "../model";

describe("location resolution", () => {
  it("places a known city and country", () => {
    const place = resolveLocation({ city: "London", country: "United Kingdom" });
    expect(place.status).toBe("placed");
    expect(place.precision).toBe("city");
    expect(place.clusterKey).toBe("London");
    expect(place.lat).toBeGreaterThan(51);
    expect(place.lat).toBeLessThan(52);
    expect(place.lon).toBeGreaterThan(-1);
    expect(place.lon).toBeLessThan(1);
    expect(place.guessedZone).toBe("Europe/London");
  });

  it("matches a city without accents and a country alias", () => {
    const place = resolveLocation({ city: "São Paulo", country: "Brasil" });
    expect(place.status).toBe("placed");
    expect(place.city).toBe("Sao Paulo");
    expect(place.region).toBe("South America");
  });

  it("uses a unique city when the country is blank", () => {
    const place = resolveLocation({ city: "Nairobi" });
    expect(place.precision).toBe("city");
    expect(place.country).toBe("Kenya");
  });

  it("does not guess when the city name is ambiguous", () => {
    const place = resolveLocation({ city: "Paris" });
    expect(place.status).toBe("unknown");
  });

  it("picks the Paris that matches the country", () => {
    const france = resolveLocation({ city: "Paris", country: "France" });
    const texas = resolveLocation({ city: "Paris", country: "United States" });
    expect(france.region).toBe("Europe");
    expect(texas.region).toBe("North America");
    expect(texas.lon).toBeLessThan(-90);
  });

  it("falls back to the country centroid", () => {
    const place = resolveLocation({ city: "Not A Real City", country: "Kenya" });
    expect(place.status).toBe("placed");
    expect(place.precision).toBe("country");
    expect(place.clusterKey).toBe("Kenya");
    expect(place.lat).toBeGreaterThan(-5);
    expect(place.lat).toBeLessThan(5);
    expect(place.lon).toBeGreaterThan(30);
    expect(place.lon).toBeLessThan(42);
    expect(place.guessedZone).toBe("Africa/Nairobi");
  });

  it("uses a state centroid when the city is missing", () => {
    const place = resolveLocation({ state: "Texas", country: "US" });
    expect(place.precision).toBe("state");
    expect(place.clusterKey).toBe("Texas");
    expect(place.region).toBe("North America");
    expect(place.guessedZone).toBe("America/Chicago");
  });

  it("ignores a room code and still uses the country", () => {
    const place = resolveLocation({ officeLocation: "20/1101", country: "Germany" });
    expect(place.precision).toBe("country");
    expect(place.country).toBe("Germany");
  });

  it("treats an office name that is a city as a city", () => {
    const place = resolveLocation({ officeLocation: "Berlin HQ", country: "Germany" });
    expect(place.precision).toBe("office");
    expect(place.city).toBe("Berlin");
  });

  it("puts a profile with no usable place in the unknown bucket", () => {
    const place = resolveLocation({ city: "", country: "", officeLocation: "20/1101" });
    expect(place).toEqual(unknownLocation());
    const people: IColleague[] = [
      {
        id: "known",
        name: "Maya Ellison",
        title: "Product designer",
        email: "maya.ellison@example.com",
        initials: "ME",
        self: false,
        avatarUrl: "",
        closeness: 0.5,
        location: resolveLocation({ city: "London", country: "United Kingdom" }),
        iana: "Europe/London",
        zoneEstimated: false,
        hours: { startMinutes: 540, endMinutes: 1020, days: ["monday"], estimated: false }
      },
      {
        id: "unknown",
        name: "Noor Hale",
        title: "Research editor",
        email: "noor.hale@example.com",
        initials: "NH",
        self: false,
        avatarUrl: "",
        closeness: 0.2,
        location: place,
        iana: "",
        zoneEstimated: true,
        hours: { startMinutes: 540, endMinutes: 1020, days: ["monday"], estimated: true }
      }
    ];
    const bucket = locationUnknown(people);
    expect(bucket.map((person) => person.name)).toEqual(["Noor Hale"]);
  });
});
