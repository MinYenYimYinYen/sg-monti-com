import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import type { EquipmentDoc } from "@/app/equipment/equipment/EquipmentTypes";
import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type {
  MaintenanceIssueDoc,
  PartWork,
  PartWorkType,
} from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";
import type { MaintenanceRequestDoc } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";
import type { PartBrand, PartDoc } from "@/app/equipment/part/PartTypes";

// TEMPORARY sample data for judging the history reports (see `returnSampleData.ts`). Dates are days
// before `today`, so every report window (30 days, 6 months, this year) gives a different answer.
// The set is hand-written to include the awkward cases: nested equipment, a unit that keeps failing,
// class-only issues, work recorded against a truck for its onboard rig, and every request status.

export type SampleData = {
  classes: EquipmentClassDoc[];
  parts: PartDoc[];
  equipment: EquipmentDoc[];
  requests: MaintenanceRequestDoc[];
  issues: MaintenanceIssueDoc[];
};

/** Stands in for Kevin, who closes things, and the three techs who file notes. */
export const SAMPLE_KEVIN_SA_ID = "9001";
const TECHS = ["9101", "9102", "9103"] as const;

function hash32(text: string, salt: number): number {
  let hash = 0x811c9dc5 ^ salt;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** A stable, valid v4-shaped UUID for a seed, so sample records pass the routes' key checks when edited. */
export function sampleUuid(seed: string): string {
  const hex = [1, 2, 3, 4].map((salt) => hash32(seed, salt * 7919).toString(16).padStart(8, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const CLASS_LABELS = {
  truck: "Truck",
  rig: "Spray Rig",
  trailer: "Trailer",
  aerator: "Aerator",
  toro: "Toro",
  backpack: "Backpack Sprayer",
  spreader: "Push Spreader",
} as const;
type ClassName = keyof typeof CLASS_LABELS;

type EquipmentRow = [
  ClassName,
  number,
  { model?: string; serial?: string; parent?: string; retired?: boolean }?,
];

// A piece of equipment is named `${class}${number}` ("rig3") everywhere below. Push spreaders have no
// records on purpose: issues about them name the class.
const EQUIPMENT_ROWS: EquipmentRow[] = [
  ["truck", 1, { model: "2019 Ford F-250", serial: "1FT7X2B6XKEC10231" }],
  ["truck", 2, { model: "2019 Ford F-250", serial: "1FT7X2B61KEC10232" }],
  ["truck", 3, { model: "2016 Ford F-350", serial: "1FT8W3B63GEA44019", retired: true }],
  ["truck", 4, { model: "2020 Ram 2500", serial: "3C6UR5CL5LG201447" }],
  ["truck", 5, { model: "2021 Chevrolet Silverado 2500HD", serial: "1GC4YLEY5MF118802" }],
  ["truck", 6, { model: "2021 Chevrolet Silverado 2500HD", serial: "1GC4YLEY1MF118931" }],
  ["truck", 7, { model: "2022 Ford F-350", serial: "1FT8W3BT2NEC30577" }],
  ["truck", 8, { model: "2023 Ram 3500", serial: "3C63R3GL7PG512290" }],
  // Rig 4 rode on Truck 3 until it was retired, and now rides on Truck 7.
  ["rig", 1, { model: "200 gal skid sprayer", parent: "truck1" }],
  ["rig", 2, { model: "200 gal skid sprayer", parent: "truck2" }],
  ["rig", 3, { model: "300 gal skid sprayer", parent: "truck8" }],
  ["rig", 4, { model: "200 gal skid sprayer", parent: "truck7" }],
  ["rig", 5, { model: "200 gal skid sprayer", parent: "truck5" }],
  ["rig", 6, { model: "100 gal spare unit" }],
  ["trailer", 1, { model: "7x16 landscape trailer" }],
  ["trailer", 2, { model: "7x14 landscape trailer" }],
  ["trailer", 3, { model: "6x12 utility trailer" }],
  ["aerator", 1, { model: "Ryan Lawnaire 28", parent: "trailer2" }],
  ["aerator", 2, { model: "Ryan Lawnaire 28" }],
  ["toro", 1, { model: "Toro Z Master 6000", parent: "trailer1" }],
  ["toro", 2, { model: "Toro Z Master 6000" }],
  ["toro", 3, { model: "Toro Grandstand 52" }],
  ["backpack", 1, { model: "Chapin 63985" }],
  ["backpack", 2, { model: "Chapin 63985" }],
  ["backpack", 3, { model: "SP Systems 4-gal" }],
  ["backpack", 4, { model: "SP Systems 4-gal" }],
];

type PartNode = { name: string; kids?: PartNode[]; retired?: boolean; brands?: PartBrand[] };
function part(name: string, kids?: PartNode[], extra?: Pick<PartNode, "retired" | "brands">): PartNode {
  return { name, ...(kids ? { kids } : {}), ...extra };
}

const PART_TREES: Record<ClassName, PartNode[]> = {
  truck: [
    part("Tires", [part("Front Left"), part("Front Right"), part("Rear Left"), part("Rear Right")]),
    part("Battery", undefined, { brands: [{ brand: "Interstate", comments: "Group 65, 36 month warranty." }] }),
    part("Alternator"),
    part("Brakes", [part("Pads"), part("Rotors")]),
  ],
  rig: [
    part("Pump", [part("Diaphragm"), part("Pressure Regulator")]),
    part("Hose Reel", [
      part("Swivel", undefined, {
        brands: [
          { brand: "Hannay", comments: "Lasts longer than the generic ones." },
          { brand: "Generic brass", comments: "Leaks within three months." },
        ],
      }),
      part("Hose"),
      part("Crank Handle"),
      part("Hose (3/8 Legacy)", undefined, { retired: true }),
    ]),
    part("Tank", [part("Agitator"), part("Lid Gasket")]),
    part("Spray Gun"),
    part("Nozzle Tips"),
  ],
  trailer: [part("Tires"), part("Hitch", [part("Coupler")]), part("Lights"), part("Ramp")],
  aerator: [part("Tines"), part("Drive Belt"), part("Hydraulic Pump"), part("Wheel Bearings")],
  toro: [part("Blades"), part("Deck Belt"), part("Deck", [part("Spindle")]), part("Battery")],
  backpack: [part("Wand"), part("Pump Seals"), part("Shoulder Strap"), part("Tank Lid")],
  spreader: [part("Wheel"), part("Gearbox"), part("Hopper Gate")],
};

/**
 * [work type or null, part path ("rig:Hose Reel>Swivel"), equipment name or null, days ago, vendor, price,
 * part notes]. A null type is a part named as the problem with nothing done yet.
 */
type WorkRow = [PartWorkType | null, string, string | null, number, string?, number?, string?];
/** `on` is an equipment name ("rig3") or "@" and a class name ("@spreader") when there is no record. */
type IssueRow = { on: string; note: string; closed?: number; work?: WorkRow[] };
type RequestRow = { ago: number; by: number; note: string; ack?: number; closed?: number; issues?: IssueRow[] };

const SITEONE = "SiteOne";
const NAPA = "NAPA";
const TORO_DEALER = "Toro Dealer";
const RYAN_PARTS = "Ryan Parts";
const AMAZON = "Amazon";

// Oldest first. Rig 3's swivel is replaced six times (a problem unit); the other rigs once or twice.
const REQUEST_ROWS: RequestRow[] = [
  {
    ago: 410, by: 0, note: "Truck 3 would not start this morning and the battery light is on.", ack: 409, closed: 405,
    issues: [
      { on: "truck3", note: "Dead battery and a corroded terminal.", closed: 405,
        work: [["replaced", "truck:Battery", "truck3", 405, NAPA, 189.99]] },
    ],
  },
  {
    ago: 395, by: 1, note: "Rig 1 hose reel is leaking at the swivel.", ack: 394, closed: 392,
    issues: [
      { on: "rig1", note: "Swivel seal gone.", closed: 392,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig1", 392, SITEONE, 22.5]] },
    ],
  },
  {
    ago: 380, by: 2, note: "Toro 1 deck belt is squealing.", ack: 379, closed: 378,
    issues: [
      { on: "toro1", note: "Glazed belt.", closed: 378,
        work: [["replaced", "toro:Deck Belt", "toro1", 378, TORO_DEALER, 41.2]] },
    ],
  },
  {
    ago: 360, by: 0, note: "Truck 8 brakes are grinding.", ack: 359, closed: 357,
    issues: [
      { on: "truck8", note: "Pads worn to metal and the rotors are scored.", closed: 357,
        work: [
          ["replaced", "truck:Brakes>Pads", "truck8", 357, NAPA, 96, "Went with ceramic pads."],
          ["replaced", "truck:Brakes>Rotors", "truck8", 357, NAPA, 210],
        ] },
    ],
  },
  {
    ago: 340, by: 1, note: "Rig 3 reel is leaking at the swivel.", ack: 339, closed: 338,
    issues: [
      { on: "rig3", note: "Swivel seal gone.", closed: 338,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig3", 338, SITEONE, 22.5]] },
    ],
  },
  {
    ago: 330, by: 2, note: "Aerator 1 is barely cutting plugs.", ack: 329, closed: 327,
    issues: [
      { on: "aerator1", note: "Tines worn short.", closed: 327,
        work: [["replaced", "aerator:Tines", "aerator1", 327, RYAN_PARTS, 380]] },
    ],
  },
  {
    ago: 315, by: 0, note: "Backpack 2 wand is leaking and the strap broke.", ack: 314, closed: 313,
    issues: [
      { on: "backpack2", note: "Loose fitting at the wand.", closed: 313,
        work: [["fixed", "backpack:Wand", "backpack2", 313]] },
      { on: "backpack2", note: "Strap tore at the buckle.", closed: 313,
        work: [["replaced", "backpack:Shoulder Strap", "backpack2", 313, AMAZON, 14.99]] },
    ],
  },
  {
    ago: 300, by: 1, note: "Truck 5 has a nail in the rear tire.", ack: 299, closed: 299,
    issues: [
      { on: "truck5", note: "Patched at the shop.", closed: 299,
        work: [["fixed", "truck:Tires>Rear Left", "truck5", 299]] },
    ],
  },
  {
    ago: 285, by: 2, note: "Rig 2 is losing pressure.", ack: 284, closed: 282,
    issues: [
      { on: "rig2", note: "Torn diaphragm.", closed: 282,
        work: [["replaced", "rig:Pump>Diaphragm", "rig2", 282, SITEONE, 64]] },
    ],
  },
  {
    ago: 270, by: 0, note: "Rig 3 reel is leaking again.", ack: 269, closed: 268,
    issues: [
      { on: "rig3", note: "Swivel seal gone.", closed: 268,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig3", 268, SITEONE, 22.5]] },
    ],
  },
  {
    ago: 255, by: 1, note: "A push spreader wheel is wobbling.", ack: 254, closed: 253,
    issues: [
      { on: "@spreader", note: "Didn't say which spreader; swapped the wheel.", closed: 253,
        work: [["replaced", "spreader:Wheel", null, 253, "Walmart", 28]] },
    ],
  },
  {
    ago: 240, by: 2, note: "Trailer 2 lights are out and the hitch sticks.", ack: 239, closed: 239,
    issues: [
      { on: "trailer2", note: "Ground wire corroded.", closed: 239,
        work: [["fixed", "trailer:Lights", "trailer2", 239]] },
      { on: "trailer2", note: "Dry and gritty.", closed: 239,
        work: [["serviced", "trailer:Hitch>Coupler", "trailer2", 239]] },
    ],
  },
  {
    ago: 230, by: 0, note: "Rig 4 pump is pulsing.", ack: 229, closed: 228,
    issues: [
      { on: "rig4", note: "Torn diaphragm.", closed: 228,
        work: [["replaced", "rig:Pump>Diaphragm", "rig4", 228, SITEONE, 64]] },
    ],
  },
  {
    ago: 225, by: 1, note: "Truck 8 spray rig tank lid is cracked and the rear tire keeps going soft.", ack: 224, closed: 222,
    issues: [
      { on: "rig3", note: "Gasket cracked.", closed: 222,
        work: [["replaced", "rig:Tank>Lid Gasket", "rig3", 222, SITEONE, 9.75]] },
      { on: "truck8", note: "Slow leak at the valve stem.", closed: 222,
        work: [["fixed", "truck:Tires>Rear Right", "truck8", 222]] },
    ],
  },
  {
    ago: 210, by: 2, note: "Rig 3 reel is leaking yet again.", ack: 209, closed: 208,
    issues: [
      { on: "rig3", note: "Swivel seal gone.", closed: 208,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig3", 208, SITEONE, 22.5]] },
    ],
  },
  {
    ago: 200, by: 0, note: "Toro 2 is tearing the grass and the deck is noisy.", ack: 199, closed: 195,
    issues: [
      { on: "toro2", note: "Dull blades.", closed: 198,
        work: [["serviced", "toro:Blades", "toro2", 198]] },
      { on: "toro2", note: "Bearing is shot; sent out.", closed: 195,
        work: [["vendorRepair", "toro:Deck>Spindle", "toro2", 195, "Lawn Equipment Pros", 145, "Back from the shop in three days."]] },
    ],
  },
  {
    ago: 185, by: 1, note: "Truck 1 battery light flickers.", ack: 184, closed: 182,
    issues: [
      { on: "truck1", note: "Failing alternator.", closed: 182,
        work: [["replaced", "truck:Alternator", "truck1", 182, "Advance Auto", 320]] },
    ],
  },
  {
    ago: 170, by: 2, note: "Aerator 2 won't pull and smells like burning rubber.", ack: 169, closed: 165,
    issues: [
      { on: "aerator2", note: "Belt slipping.", closed: 168,
        work: [["replaced", "aerator:Drive Belt", "aerator2", 168, RYAN_PARTS, 58]] },
      { on: "aerator2", note: "Seeping at the shaft.", closed: 165,
        work: [["vendorRepair", "aerator:Hydraulic Pump", "aerator2", 165, "Hydraulics Plus", 410]] },
    ],
  },
  {
    ago: 155, by: 0, note: "Rig 5 spray gun trigger sticks.", ack: 154, closed: 154,
    issues: [
      { on: "rig5", note: "Gummed up with dried product.", closed: 154,
        work: [["serviced", "rig:Spray Gun", "rig5", 154]] },
    ],
  },
  {
    ago: 150, by: 2, note: "Truck 5 air conditioning is not blowing cold.", ack: 149, closed: 149, issues: [],
  },
  {
    ago: 140, by: 1, note: "Rig 3 reel is leaking and the hose cracked.", ack: 139, closed: 138,
    issues: [
      { on: "rig3", note: "Swivel seal gone.", closed: 138,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig3", 138, SITEONE, 22.5]] },
      { on: "rig3", note: "Cracked near the reel.", closed: 138,
        work: [["replaced", "rig:Hose Reel>Hose", "rig3", 138, SITEONE, 74]] },
    ],
  },
  {
    ago: 120, by: 2, note: "Truck 7 died at the job site.", ack: 119, closed: 119,
    issues: [
      { on: "truck7", note: "Dead battery.", closed: 119,
        work: [["replaced", "truck:Battery", "truck7", 119, NAPA, 189.99]] },
    ],
  },
  {
    ago: 110, by: 0, note: "One of the backpack sprayers is leaking at the pump.", ack: 109, closed: 108,
    issues: [
      { on: "@backpack", note: "Didn't say which one; reseated and replaced seals.", closed: 108,
        work: [["replaced", "backpack:Pump Seals", null, 108, AMAZON, 11.5]] },
    ],
  },
  {
    ago: 100, by: 1, note: "Backpack 1 won't hold pressure.", ack: 99, closed: 98,
    issues: [
      { on: "backpack1", note: "Dried-out seals.", closed: 98,
        work: [["replaced", "backpack:Pump Seals", "backpack1", 98, AMAZON, 11.5]] },
    ],
  },
  {
    ago: 95, by: 2, note: "Rig 4 reel is dripping.", ack: 94, closed: 93,
    issues: [
      { on: "rig4", note: "Swivel seal gone.", closed: 93,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig4", 93, SITEONE, 22.5]] },
    ],
  },
  {
    ago: 90, by: 0, note: "Truck 2 front tires are bald.", ack: 89, closed: 88,
    issues: [
      { on: "truck2", note: "Both fronts worn through.", closed: 88,
        work: [
          ["replaced", "truck:Tires>Front Left", "truck2", 88, "Discount Tire", 165],
          ["replaced", "truck:Tires>Front Right", "truck2", 88, "Discount Tire", 165],
        ] },
    ],
  },
  {
    ago: 75, by: 1, note: "Rig 3 reel leaking again, same spot.", ack: 74, closed: 73,
    issues: [
      { on: "rig3", note: "Swivel seal gone.", closed: 73,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig3", 73, SITEONE, 22.5]] },
    ],
  },
  {
    ago: 60, by: 2, note: "Toro 3 will not start.", ack: 59, closed: 58,
    issues: [
      { on: "toro3", note: "Battery won't hold a charge.", closed: 58,
        work: [["replaced", "toro:Battery", "toro3", 58, TORO_DEALER, 119]] },
    ],
  },
  {
    ago: 52, by: 0, note: "Push spreader gearbox is grinding.", ack: 51, closed: 50,
    issues: [
      { on: "@spreader", note: "Stripped gears.", closed: 50,
        work: [["replaced", "spreader:Gearbox", null, 50, "Scotts Parts", 45]] },
    ],
  },
  {
    ago: 45, by: 1, note: "Truck 4 brakes squeak and the wipers streak.", ack: 44, closed: 41,
    issues: [
      { on: "truck4", note: "Pads at the wear indicator.", closed: 42,
        work: [["replaced", "truck:Brakes>Pads", "truck4", 42, NAPA, 88]] },
      { on: "truck4", note: "Wipers are streaking; no part in the library for them.", closed: 41 },
    ],
  },
  {
    ago: 35, by: 2, note: "Trailer 1 ramp is bent.", ack: 34, closed: 29,
    issues: [
      { on: "trailer1", note: "Bent after a drop; welded and straightened.", closed: 30,
        work: [["vendorRepair", "trailer:Ramp", "trailer1", 30, "Weld It Fabrication", 240]] },
    ],
  },
  {
    ago: 30, by: 0, note: "Aerator 1 hydraulic hose is weeping and one wheel wobbles.", ack: 29,
    issues: [
      { on: "aerator1", note: "Fitting is weeping.",
        work: [["fixed", "aerator:Hydraulic Pump", "aerator1", 27]] },
      { on: "aerator1", note: "Need to check the left wheel bearing.",
        work: [[null, "aerator:Wheel Bearings", "aerator1", 30, undefined, undefined, "Left wheel wobbles; not yet looked at."]] },
    ],
  },
  {
    ago: 20, by: 1, note: "Rig 3 reel is leaking AGAIN.", ack: 19,
    issues: [
      { on: "rig3", note: "Swivel seal gone. Thinking about a different brand.", closed: 19,
        work: [["replaced", "rig:Hose Reel>Swivel", "rig3", 19, SITEONE, 22.5, "Thinking about trying a Hannay swivel."]] },
    ],
  },
  {
    ago: 12, by: 2, note: "Truck 8 check engine light is on and the rig pressure is low.", ack: 11,
    issues: [
      { on: "truck8", note: "Pull the code; light came on after the last fill-up." },
      { on: "truck8", note: "Rig 3 pressure won't hold; swapped the regulator.",
        work: [["replaced", "rig:Pump>Pressure Regulator", "rig3", 10, SITEONE, 88]] },
    ],
  },
  { ago: 8, by: 0, note: "Toro 1 deck belt is squealing again.", ack: 7 },
  { ago: 4, by: 1, note: "Two backpack sprayers leak at the tank lid, and a push spreader gate sticks." },
  { ago: 3, by: 2, note: "Truck 6 needs an oil change and tire rotation." },
  { ago: 2, by: 0, note: "Rig 4 sprays uneven; I think a nozzle is clogged." },
  { ago: 1, by: 1, note: "Rig 1 hose reel crank handle broke off." },
];

type Names = {
  classKeys: Record<ClassName, string>;
  equipmentKeys: Map<string, string>;
  partKeys: Map<string, string>;
};

function isoAt(today: string, daysAgo: number): string {
  return `${dateStrings.subDays(today, daysAgo)}T15:00:00.000Z`;
}

function buildClassesPartsEquipment(today: string): Pick<SampleData, "classes" | "parts" | "equipment"> & { names: Names } {
  const stamp = isoAt(today, 500);
  const classKeys = {} as Record<ClassName, string>;
  const classes: EquipmentClassDoc[] = (Object.keys(CLASS_LABELS) as ClassName[]).map((name) => {
    classKeys[name] = sampleUuid(`class-${name}`);
    return { classKey: classKeys[name], label: CLASS_LABELS[name], createdAt: stamp, updatedAt: stamp };
  });

  const parts: PartDoc[] = [];
  const partKeys = new Map<string, string>();
  function addParts(className: ClassName, nodes: PartNode[], parentPath: string | null) {
    for (const node of nodes) {
      const path = parentPath === null ? node.name : `${parentPath}>${node.name}`;
      const partKey = sampleUuid(`part-${className}-${path}`);
      partKeys.set(`${className}:${path}`, partKey);
      parts.push({
        partKey,
        classKey: classKeys[className],
        ...(parentPath !== null ? { parentPartKey: partKeys.get(`${className}:${parentPath}`) } : {}),
        name: node.name,
        brands: node.brands ?? [],
        ...(node.retired ? { retired: true } : {}),
        createdAt: stamp,
        updatedAt: stamp,
      });
      if (node.kids) addParts(className, node.kids, path);
    }
  }
  for (const className of Object.keys(PART_TREES) as ClassName[]) addParts(className, PART_TREES[className], null);

  const equipmentKeys = new Map<string, string>();
  for (const [className, id] of EQUIPMENT_ROWS) equipmentKeys.set(`${className}${id}`, sampleUuid(`equipment-${className}${id}`));
  const equipment: EquipmentDoc[] = EQUIPMENT_ROWS.map(([className, id, options]) => ({
    equipmentKey: equipmentKeys.get(`${className}${id}`) as string,
    classKey: classKeys[className],
    equipmentId: id,
    ...(options?.model ? { modelNumber: options.model } : {}),
    ...(options?.serial ? { serialNumber: options.serial } : {}),
    ...(options?.parent ? { parentEquipmentKey: lookup(equipmentKeys, options.parent, "equipment") } : {}),
    ...(options?.retired ? { retired: true } : {}),
    createdAt: stamp,
    updatedAt: stamp,
  }));

  return { classes, parts, equipment, names: { classKeys, equipmentKeys, partKeys } };
}

function lookup(map: Map<string, string>, name: string, what: string): string {
  const key = map.get(name);
  if (!key) throw new Error(`Sample data names a ${what} that does not exist: ${name}`);
  return key;
}

/** The whole sample set, deterministic for a given `today`. Throws at once if a row names something missing. */
export function buildSampleData(today: string = dateStrings.today()): SampleData {
  const { classes, parts, equipment, names } = buildClassesPartsEquipment(today);
  const requests: MaintenanceRequestDoc[] = [];
  const issues: MaintenanceIssueDoc[] = [];

  REQUEST_ROWS.forEach((row, requestIndex) => {
    const requestId = sampleUuid(`request-${requestIndex}`);
    const status = row.closed !== undefined ? "closed" : row.ack !== undefined ? "acknowledged" : "submitted";
    requests.push({
      requestId,
      techComment: row.note,
      reportedBySaId: TECHS[row.by],
      status,
      ...(row.ack !== undefined ? { acknowledgedAt: isoAt(today, row.ack) } : {}),
      ...(row.closed !== undefined ? { closedAt: isoAt(today, row.closed), closedBySaId: SAMPLE_KEVIN_SA_ID } : {}),
      createdAt: isoAt(today, row.ago),
      updatedAt: isoAt(today, row.closed ?? row.ack ?? row.ago),
    });

    (row.issues ?? []).forEach((issue, issueIndex) => {
      const target = issue.on.startsWith("@")
        ? { classKey: lookup(new Map(Object.entries(names.classKeys)), issue.on.slice(1), "class") }
        : { equipmentKey: lookup(names.equipmentKeys, issue.on, "equipment") };
      const partWork: PartWork[] = (issue.work ?? []).map(([workType, path, equipmentName, ago, vendor, price, partWorkComment]) => ({
        partKey: lookup(names.partKeys, path, "part"),
        ...(equipmentName ? { equipmentKey: lookup(names.equipmentKeys, equipmentName, "equipment") } : {}),
        ...(workType ? { workType } : {}),
        ...(vendor !== undefined ? { vendor } : {}),
        ...(price !== undefined ? { price } : {}),
        performedOn: dateStrings.subDays(today, ago),
        ...(partWorkComment ? { partWorkComment } : {}),
      }));
      issues.push({
        issueId: sampleUuid(`issue-${requestIndex}-${issueIndex}`),
        requestId,
        ...target,
        issueComment: issue.note,
        ...(issue.closed !== undefined
          ? { closedOn: dateStrings.subDays(today, issue.closed), closedBySaId: SAMPLE_KEVIN_SA_ID }
          : {}),
        partWork,
        createdAt: isoAt(today, row.ack ?? row.ago),
        updatedAt: isoAt(today, issue.closed ?? row.ack ?? row.ago),
      });
    });
  });

  return { classes, parts, equipment, requests, issues };
}
