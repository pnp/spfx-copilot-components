import { loadNetwork, loadPhotoBlobs } from "./loadNetwork";
import { type IGraphReader } from "../model";

const MAYA = "11111111-1111-1111-1111-111111111111";
const NOOR = "22222222-2222-2222-2222-222222222222";
const ADA = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

function person(id: string, name: string): { [key: string]: unknown } {
  const email = `${name.toLowerCase().replace(/ /g, ".")}@example.com`;
  return {
    id,
    displayName: name,
    jobTitle: "Colleague",
    userPrincipalName: email,
    scoredEmailAddresses: [{ address: email, relevanceScore: 0.5 }]
  };
}

function reader(handlers: {
  getJson: (path: string) => Promise<unknown>;
  postJson: (path: string, body: unknown) => Promise<unknown>;
}): IGraphReader {
  return handlers;
}

describe("network load", () => {
  it("caps the colleague request and the returned list", async () => {
    let peoplePath = "";
    const many = Array.from({ length: 40 }, (_item, index) => person(
      `00000000-0000-0000-0000-${("000000000000" + String(index)).slice(-12)}`,
      `Person ${index}`
    ));
    const network = await loadNetwork(reader({
      getJson: async (path) => {
        if (path.indexOf("/me/people") === 0) {
          peoplePath = path;
          return { value: many };
        }
        return { id: ADA, displayName: "Ada North", mail: "ada.north@example.com", city: "Stockholm", country: "Sweden" };
      },
      postJson: async (_path, body) => {
        const requests = (body as { requests: Array<{ id: string }> }).requests;
        return { responses: requests.map((item) => ({ id: item.id, status: 200, body: { value: [] } })) };
      }
    }), 15);
    expect(peoplePath).toContain("$top=15");
    expect(network.colleagues).toHaveLength(15);
    const capped = await loadNetwork(reader({
      getJson: async (path) => {
        if (path.indexOf("/me/people") === 0) {
          peoplePath = path;
          return { value: many };
        }
        return {};
      },
      postJson: async (_path, body) => {
        const requests = (body as { requests: Array<{ id: string }> }).requests;
        return { responses: requests.map((item) => ({ id: item.id, status: 404, body: {} })) };
      }
    }), 80);
    expect(peoplePath).toContain("$top=30");
    expect(capped.colleagues.length).toBeLessThanOrEqual(30);
  });

  it("places successful profiles, keeps a failed profile in Location unknown, and reads working hours", async () => {
    const batches: unknown[] = [];
    const network = await loadNetwork(reader({
      getJson: async (path) => {
        if (path.indexOf("/me/people") === 0) {
          return { value: [person(MAYA, "Maya Ellison"), person(NOOR, "Noor Hale")] };
        }
        return {
          id: ADA,
          displayName: "Ada North",
          mail: "ada.north@example.com",
          jobTitle: "Designer",
          city: "Stockholm",
          country: "Sweden"
        };
      },
      postJson: async (_path, body) => {
        batches.push(body);
        const requests = (body as { requests: Array<{ id: string; method: string; body?: { schedules?: string[] } }> }).requests;
        if (requests[0] && requests[0].id.indexOf("user-") === 0) {
          return {
            responses: requests.map((item) => {
              if (item.id === "user-2") {
                return { id: item.id, status: 404, body: { error: { code: "ErrorItemNotFound" } } };
              }
              if (item.id === "user-1") {
                return {
                  id: item.id,
                  status: 200,
                  body: {
                    id: MAYA,
                    displayName: "Maya Ellison",
                    mail: "maya.ellison@example.com",
                    jobTitle: "Product designer",
                    city: "London",
                    country: "United Kingdom"
                  }
                };
              }
              return {
                id: item.id,
                status: 200,
                body: {
                  id: ADA,
                  displayName: "Ada North",
                  mail: "ada.north@example.com",
                  jobTitle: "Designer",
                  city: "Stockholm",
                  country: "Sweden"
                }
              };
            })
          };
        }
        return {
          responses: [{
            id: requests[0].id,
            status: 200,
            body: {
              value: [
                {
                  scheduleId: "maya.ellison@example.com",
                  workingHours: {
                    daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
                    startTime: "09:00:00.0000000",
                    endTime: "17:00:00.0000000",
                    timeZone: { name: "GMT Standard Time" }
                  }
                },
                { scheduleId: "noor.hale@example.com", error: { message: "Not found" } },
                {
                  scheduleId: "ada.north@example.com",
                  workingHours: {
                    daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
                    startTime: "08:00:00.0000000",
                    endTime: "16:00:00.0000000",
                    timeZone: { name: "W. Europe Standard Time" }
                  }
                }
              ]
            }
          }]
        };
      }
    }), 15);

    expect(batches.length).toBe(2);
    const maya = network.colleagues.find((person) => person.id === MAYA);
    const noor = network.colleagues.find((person) => person.id === NOOR);
    expect(maya && maya.location.city).toBe("London");
    expect(maya && maya.iana).toBe("Europe/London");
    expect(maya && maya.zoneEstimated).toBe(false);
    expect(maya && maya.hours.estimated).toBe(false);
    expect(maya && maya.hours.startMinutes).toBe(540);
    expect(noor && noor.location.status).toBe("unknown");
    expect(network.profileFailures).toContain(NOOR);
    expect(network.you && network.you.location.city).toBe("Stockholm");
    expect(network.you && network.you.iana).toBe("Europe/Berlin");
    expect(network.you && network.you.self).toBe(true);
  });

  it("loads photos from a batch and skips a missing photo", async () => {
    const bytes = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    let binary = "";
    bytes.forEach((value) => { binary += String.fromCharCode(value); });
    const encoded = btoa(binary);
    const photos = await loadPhotoBlobs(reader({
      getJson: async () => ({}),
      postJson: async (_path, body) => {
        const requests = (body as { requests: Array<{ id: string }> }).requests;
        expect(requests.length).toBeLessThanOrEqual(20);
        return {
          responses: [
            { id: requests[0].id, status: 200, headers: { "Content-Type": "image/jpeg" }, body: encoded },
            { id: requests[1].id, status: 404, body: { error: { code: "ErrorItemNotFound" } } }
          ]
        };
      }
    }), [{ id: MAYA }, { id: NOOR }]);
    expect(photos[MAYA] && photos[MAYA].size).toBe(16);
    expect(photos[NOOR]).toBeUndefined();
  });
});
