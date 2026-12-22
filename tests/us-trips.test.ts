import { describe, expect, it } from "vitest";
import {
  ALL_JURISDICTIONS,
  CA_PROVINCES,
  joinAllUsTrips,
  parseUsTrips,
  parseUsTripsGeo,
  parseUsTripsPhotos,
  STATE_BY_CODE,
  US_STATES,
} from "../lib/us-trips";
import { loadAllTrips } from "../app/trips/bits";

describe("US_STATES & CA_PROVINCES metadata", () => {
  it("contains all 50 US states and 10 Canadian provinces with unique codes and tile-grid positions", () => {
    expect(US_STATES.length).toBe(50);
    expect(CA_PROVINCES.length).toBe(10);
    expect(ALL_JURISDICTIONS.length).toBe(60);
    expect(STATE_BY_CODE.size).toBe(60);
    const usCoords = new Set(US_STATES.map((s) => `${s.col},${s.row}`));
    expect(usCoords.size).toBe(50);
    for (const s of US_STATES) {
      expect(s.col).toBeGreaterThanOrEqual(0);
      expect(s.col).toBeLessThan(12);
      expect(s.row).toBeGreaterThanOrEqual(0);
      expect(s.row).toBeLessThan(8);
      const [minLon, minLat, maxLon, maxLat] = s.bbox;
      expect(minLon).toBeLessThan(maxLon);
      expect(minLat).toBeLessThan(maxLat);
    }
    for (const p of CA_PROVINCES) {
      expect(p.country).toBe("CA");
      const [minLon, minLat, maxLon, maxLat] = p.bbox;
      expect(minLon).toBeLessThan(maxLon);
      expect(minLat).toBeLessThan(maxLat);
    }
  });
});

describe("parseUsTrips", () => {
  it("drops malformed entries and preserves valid courses and trips", () => {
    const parsed = parseUsTrips({
      compiledAt: "2026-12-21",
      _access: { DF: "daily fee", R: "resort" },
      courses: [
        {
          slug: "bandon-dunes",
          name: "Bandon Dunes",
          state: "OR",
          locality: "Bandon",
          architect: "David McLay Kidd",
          access: ["R"],
          fee: { low: 120, high: 375, note: "seasonal" },
          tee: { yards: 6732, slope: 138, rating: 73.4, name: "Black" },
          highlight: "Original walking-only links on the southern Oregon coast.",
          url: "https://bandondunesgolf.com/",
          facilitySlug: null,
          layoutSlug: null,
          provenance: { checked: "2026-12-21", source: "https://bandondunesgolf.com/", note: null },
        },
        { slug: "BAD SLUG", name: "Broken" },
      ],
      trips: [
        {
          slug: "bandon-walking",
          state: "OR",
          tier: "flagship",
          seasons: ["spring", "summer", "fall"],
          title: "Bandon Dunes, walking only",
          tagline: "Three links courses on the southern Oregon coast",
          when: "May to October",
          nights: 2,
          base: "The Lodge at Bandon Dunes",
          airport: { code: "OTH", name: "Southwest Oregon Regional", drive: "30m", note: null },
          courses: ["bandon-dunes", "bandon-dunes"],
          days: ["Fri · arrive", "Sat · 36 holes", "Sun · morning round"],
          story: "A walking-only pilgrimage.",
        },
        { slug: "broken-trip", state: "XX" },
      ],
    });
    expect(parsed.courses).toHaveLength(1);
    expect(parsed.trips).toHaveLength(1);
    expect(parsed.trips[0].state).toBe("OR");
  });

  it("parses geo and photos safely", () => {
    const geo = parseUsTripsGeo({
      points: {
        "bandon-dunes": {
          lat: 43.187,
          lon: -124.389,
          precision: "course_feature",
          display: "Bandon Dunes",
          osmId: "way/1",
          source: "nominatim",
          query: "Bandon Dunes",
          checked: "2026-12-21",
        },
      },
      airports: {},
    });
    expect(geo.points["bandon-dunes"].precision).toBe("course_feature");

    const photos = parseUsTripsPhotos({
      licenses: { "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/" },
      photos: [],
    });
    expect(photos.photos).toEqual([]);
  });
});

describe("joinAllUsTrips", () => {
  it("computes fee totals and joins played facilities cleanly", () => {
    const usFile = parseUsTrips({
      compiledAt: "2026-12-21",
      _access: { DF: "daily fee" },
      courses: [
        {
          slug: "c-one",
          name: "Course One",
          state: "NC",
          locality: "Sanford",
          architect: "Mike Strantz",
          access: ["DF"],
          fee: { low: 150, high: 250, note: "seasonal" },
          tee: { yards: 6557, slope: 150, rating: 73.2, name: "Ripper" },
          highlight: "Dramatic sandhills routing.",
          url: "https://example.com/1",
          facilitySlug: "tobacco-road-golf-club",
          layoutSlug: null,
          provenance: { checked: "2026-12-21", source: "https://example.com/1", note: null },
        },
        {
          slug: "c-two",
          name: "Course Two",
          state: "NC",
          locality: "Pinehurst",
          architect: "Donald Ross",
          access: ["DF"],
          fee: { low: 200, high: 300, note: "seasonal" },
          tee: { yards: 6800, slope: 135, rating: 72.5, name: "Back" },
          highlight: "Classic Ross greens.",
          url: "https://example.com/2",
          facilitySlug: null,
          layoutSlug: null,
          provenance: { checked: "2026-12-21", source: "https://example.com/2", note: null },
        },
      ],
      trips: [
        {
          slug: "nc-sandhills-test",
          state: "NC",
          tier: "flagship",
          seasons: ["spring", "fall"],
          title: "Sandhills Test",
          tagline: "Two North Carolina standouts",
          when: "Spring and fall",
          nights: 2,
          base: "Pinehurst Village",
          airport: { code: "RDU", name: "Raleigh-Durham International", drive: "1h 15m", note: null },
          courses: ["c-one", "c-two"],
          days: ["Fri", "Sat", "Sun"],
          story: "Great golf.",
        },
      ],
    });

    const facilities = new Map([
      [
        "tobacco-road-golf-club",
        {
          slug: "tobacco-road-golf-club",
          name: "Tobacco Road Golf Club",
          country: "US",
          region: "NC",
          locality: "Sanford",
          played: true,
          layouts: [
            {
              slug: "tobacco-road-golf-club",
              grintLayoutName: null,
              played: true,
              timesPlayed: 2,
              avgScore: 86,
              flags: [],
              personalRank: 5,
              ratings: null,
            },
          ],
        },
      ],
    ]);

    const res = joinAllUsTrips({
      california: null,
      caGeo: null,
      caPhotos: null,
      usFile,
      usGeo: null,
      usPhotos: null,
      facilities: facilities as never,
    });

    expect(res.trips).toHaveLength(1);
    expect(res.trips[0].fee).toEqual({ low: 350, high: 550 });
    expect(res.trips[0].played).toBe(1);
    expect(res.trips[0].courses[0].statePlayed).toBe("played");
    expect(res.trips[0].courses[1].statePlayed).toBe("unplayed");
    expect(res.statesCovered).toBe(1);
    expect(res.statesPlayed).toBe(1);
  });

  it("loads all 50 US states and 10 Canadian provinces with geocoded stops and hero photos", () => {
    const { all } = loadAllTrips();
    expect(all.statesCovered).toBe(50);
    expect(all.provincesCovered).toBe(10);
    expect(all.trips.length).toBe(101);
    expect(all.byState.get("CA")?.length).toBe(9);
    expect(all.byState.get("ON")?.length).toBe(3);
    expect(all.provincesPlayed).toBeGreaterThanOrEqual(1);
    for (const t of all.trips) {
      expect(t.stops.length).toBe(t.courses.length + 1);
      expect(t.photos.hero).not.toBeNull();
    }
  });
});

describe("trip power ranking & location tailoring", async () => {
  const { estimateTravel, MONTHS, personalizedTripScore, rankAllTrips, tripCourseSpread } =
    await import("../lib/trip-ranking");

  it("ranks all 101 trips #1..#101 with unique contiguous ranks", () => {
    const { all } = loadAllTrips();
    const map = rankAllTrips(all.trips);
    expect(map.size).toBe(101);
    const ranks = [...map.values()].map((x) => x.rank).sort((a, b) => a - b);
    expect(ranks[0]).toBe(1);
    expect(ranks[ranks.length - 1]).toBe(101);
    expect(new Set(ranks).size).toBe(101);
    const bandon = map.get("bandon-dunes-pilgrimage")!;
    expect(bandon.rank).toBeLessThanOrEqual(5);
    expect(bandon.total).toBeGreaterThan(85);
  });

  it("distinguishes drivable weekends from flights and personalizes rankings by home city", () => {
    const seattle = { lat: 47.6062, lon: -122.3321 };
    const chambers = { lat: 47.2007, lon: -122.5715 };
    const pinehurst = { lat: 35.1895, lon: -79.4694 };

    const drive = estimateTravel(seattle, chambers, 45);
    expect(drive.mode).toBe("drive");
    expect(drive.bucket).toBe("drivable");
    expect(drive.label).toContain("drive");

    const flight = estimateTravel(seattle, pinehurst, 75);
    expect(flight.mode).toBe("flight");
    expect(flight.bucket).toBe("long-haul");
    expect(flight.label).toContain("flight");

    expect(personalizedTripScore(85, drive)).toBeGreaterThan(personalizedTripScore(85, flight));
  });

  it("computes course spread labels and tight-loop classification across all 101 trips", () => {
    const { all } = loadAllTrips();
    const bandon = all.bySlug.get("bandon-dunes-pilgrimage")!;
    const bandonSpread = tripCourseSpread(bandon.stops);
    expect(bandonSpread.maxMiles).toBeLessThanOrEqual(5);
    expect(bandonSpread.label).toBe("Same resort");
    expect(bandonSpread.tight).toBe(true);

    let tightCount = 0;
    for (const trip of all.trips) {
      const spread = tripCourseSpread(trip.stops);
      expect(spread.maxMiles).toBeGreaterThanOrEqual(0);
      expect(spread.maxMiles).toBeLessThanOrEqual(160);
      expect(spread.tight).toBe(spread.maxMiles <= 35);
      if (spread.tight) tightCount += 1;
    }
    expect(tightCount).toBeGreaterThan(40);
  });

  it("maps all 12 calendar months to valid trip seasons", () => {
    expect(MONTHS).toHaveLength(12);
    const validSeasons = new Set(["spring", "summer", "fall", "winter"]);
    MONTHS.forEach((m, idx) => {
      expect(m.index).toBe(idx);
      expect(m.short.length).toBe(3);
      expect(validSeasons.has(m.season)).toBe(true);
    });
  });

  it("loads mathematically validated, grounded scorecards for trip courses", async () => {
    const { loadTripScorecards } = await import("../lib/load");
    const scFile = loadTripScorecards();
    expect(scFile).not.toBeNull();
    expect(scFile!.count).toBeGreaterThanOrEqual(280);
    const bandon = scFile!.scorecards["bandon-dunes"];
    expect(bandon).toBeDefined();
    expect(bandon.holes).toBe(18);
    expect(bandon.parTotal).toBe(72);
    expect(bandon.tees[0].total).toBeGreaterThan(6500);
    for (const sc of Object.values(scFile!.scorecards)) {
      expect(sc.par.reduce((a, b) => a + b, 0)).toBe(sc.parTotal);
      expect(sc.tees.length).toBeGreaterThanOrEqual(1);
      for (const tee of sc.tees) {
        expect(tee.yards.reduce((a, b) => a + b, 0)).toBe(tee.total);
      }
      expect(sc.sourceUrl.startsWith("https://")).toBe(true);
    }
  });

  it("projects OSM golf course layouts into architectural SVG geometry with valid scale bars", async () => {
    const { projectLayoutToSvg } = await import("../lib/trip-layouts");
    const sample = {
      type: "FeatureCollection" as const,
      features: [
        {
          type: "Feature" as const,
          properties: { k: "fairway" as const },
          geometry: {
            type: "Polygon" as const,
            coordinates: [[
              [-124.39, 43.185],
              [-124.385, 43.185],
              [-124.385, 43.19],
              [-124.39, 43.19],
              [-124.39, 43.185],
            ]] as [number, number][][],
          },
        },
        {
          type: "Feature" as const,
          properties: { k: "green" as const },
          geometry: {
            type: "Polygon" as const,
            coordinates: [[
              [-124.386, 43.189],
              [-124.3855, 43.189],
              [-124.3855, 43.1895],
              [-124.386, 43.1895],
              [-124.386, 43.189],
            ]] as [number, number][][],
          },
        },
        {
          type: "Feature" as const,
          properties: { k: "hole" as const, ref: "1", par: 4 },
          geometry: {
            type: "LineString" as const,
            coordinates: [
              [-124.3895, 43.1855],
              [-124.3858, 43.1892],
            ] as [number, number][],
          },
        },
      ],
    };
    const proj = projectLayoutToSvg(sample, 760, 420, 32);
    expect(proj).not.toBeNull();
    expect(proj!.polygons).toHaveLength(2);
    expect(proj!.polygons[0].k).toBe("fairway");
    expect(proj!.polygons[1].k).toBe("green");
    expect(proj!.holes).toHaveLength(1);
    expect(proj!.holes[0].ref).toBe(1);
    expect(proj!.scalePx).toBeGreaterThan(30);
    expect(proj!.scaleYards).toBeGreaterThanOrEqual(100);
  });
});



