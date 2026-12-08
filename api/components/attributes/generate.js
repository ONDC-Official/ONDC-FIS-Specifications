// Generates the PL field rules (attribute sets) and the matching example sets
// from the PL examples (TECH-1856).
//
//   node attributes/generate.js          write attributes/ and examples/sets/
//   node attributes/generate.js --check  exit 1 if the committed files differ
//
// The build (app.js) runs the check, so the field rules cannot drift from the
// examples. When you add or change a PL example, add it to SETS below if it is
// new, run this script, and review the diff: required flags come from the
// examples (a field is MANDATORY when every example of the set sends it),
// except personal details (from docs/common-forms-fields.md) and display-only
// fields (always OPTIONAL).
const path = require("path");
const fs = require("fs");
const C = path.resolve(__dirname, "..");
const yaml = require("js-yaml");
const load = (f) => yaml.load(fs.readFileSync(path.join(C, f), "utf8"));
const enumFile = load("enum/default/index.yaml");
const tagsFile = load("tags/default/index.yaml");
const PL = "examples/personal-loans";
const DD = "examples/dedupe";

// Use cases: one attribute set (and one example set) per group of messages
// whose required fields differ.
const SETS = {
  "Personal-Loan": {
    summary: "Personal Loan - offer and loan journey",
    search: [`${PL}/search/search-request-common.yaml`, `${PL}/search/search_request_offer.yaml`, `${PL}/search/search_request_offline.yaml`],
    on_search: [`${PL}/on_search/on_search_request_common.yaml`, `${PL}/on_search/on_search_request_offer.yaml`, `${PL}/on_search/on_search_request_offline.yaml`],
    select: [`${PL}/select/select_request_offer.yaml`, `${PL}/select/select_request_offline.yaml`],
    on_select: [`${PL}/on_select/on_select_request_offer.yaml`, `${PL}/on_select/on_select_request_offline.yaml`],
    on_status: ["sr_kyc", "sr_bank_account", "sr_repayment", "sr_loan_agreement", "offline_pending", "offline_kyc", "offline_bank_account", "offline_repayment", "offline_loan_agreement"].map((k) => `${PL}/on_status/on_status_${k}.yaml`),
    on_confirm: [`${PL}/on_confirm/on_confirm_request_sr.yaml`, `${PL}/on_confirm/on_confirm_request_offline.yaml`],
  },
  "Personal-Loan-Dedupe": {
    summary: "Personal Loan - dedupe check",
    select: [`${DD}/select/select_request.yaml`],
    on_select: [`${DD}/on_select/on_select_request.yaml`, `${DD}/on_select/on_select_request_rejected.yaml`],
  },
  "Personal-Loan-No-Offer": {
    summary: "Personal Loan - no offer",
    on_search: ["cibil", "pincode", "limits", "lender_policy"].map((k) => `${PL}/on_search/on_search_no_offer_${k}.yaml`),
  },
  "Personal-Loan-Journey-Submission": {
    summary: "Personal Loan - submission id of the lender's journey form (optional)",
    select: [`${PL}/select/select_request_sr_submission.yaml`, `${PL}/select/select_request_offline_submission.yaml`],
    on_select: [`${PL}/on_select/on_select_request_sr_submission.yaml`, `${PL}/on_select/on_select_request_offline_submission.yaml`],
  },
  "Personal-Loan-Rejection": {
    summary: "Personal Loan - rejection during the journey",
    on_status: ["kyc", "bank_account", "repayment", "esign"].map((k) => `${PL}/on_status/on_status_rejected_${k}.yaml`),
  },
  "Personal-Loan-Servicing": {
    summary: "Personal Loan - EMI updates and servicing after disbursal",
    on_status: [`${PL}/on_status/on_status_emi_paid_1.yaml`, `${PL}/on_status/on_status_emi_paid_2.yaml`],
    update: ["foreclosure", "pre_part_payment", "missed_emi_payment"].map((k) => `${PL}/update/update_request_${k}.yaml`),
    on_update: ["foreclosure", "pre_part_payment", "missed_emi_payment"].flatMap((k) => [`${PL}/on_update/on_update_request_${k}.yaml`, `${PL}/on_update/on_update_request_${k}_paid.yaml`]),
  },
};

// ---- Descriptions ----
const D = {
  context: "Context of the message: domain, action, version, participants and transaction",
  location: "Location where the transaction takes place",
  country: "Country of the transaction",
  "country.code": "Country code, ISO 3166-1 alpha-3",
  city: "City of the transaction",
  "city.code": "City code. '*' means every city the lender serves",
  domain: "Domain of the message. Always ONDC:FIS12:PL for Personal Loan",
  action: "Action of this message",
  version: "Version of the specification. Always 2.3.0",
  bap_id: "Subscriber id of the borrower app (BAP)",
  bap_uri: "Subscriber URI of the borrower app (BAP)",
  bpp_id: "Subscriber id of the lender platform (BPP)",
  bpp_uri: "Subscriber URI of the lender platform (BPP)",
  transaction_id: "Unique id of the transaction. Stays the same from search to the end of the loan",
  "params.transaction_id": "Reference of the payment transaction",
  message_id: "Unique id of the request. The callback uses the same message_id",
  timestamp: "Time the message was created, RFC 3339",
  "time.timestamp": "Time of the payment, RFC 3339",
  ttl: "How long the message is valid, ISO 8601 duration",
  "quote.ttl": "How long the offer is valid, ISO 8601 duration",
  message: "Message body",
  intent: "Search intent of the borrower app",
  category: "Category the borrower app searches for",
  payment: "Payment terms of the search",
  collected_by: "Who collects the payment. CONSUMER for the disbursal to the borrower",
  catalog: "Catalog of the lender",
  providers: "Lenders in the catalog",
  provider: "Lender of the order",
  descriptor: "Name and details of the object",
  "descriptor.code": "Code of the object, from the enum list",
  name: "Name",
  "instructions.name": "Method used for the step (KYC, bank account verification, repayment, loan agreement)",
  short_desc: "Short description",
  long_desc: "Long description",
  images: "Images of the lender",
  url: "URL",
  "images.url": "URL of the image",
  "form.url": "URL of the lender's journey form",
  "documents.url": "URL to download the document",
  "payments.url": "Payment link for the servicing payment",
  size_type: "Size of the image",
  categories: "Loan categories of the lender",
  id: "Unique id of the object",
  "order.id": "Order id given by the lender",
  "categories.id": "Category id, from the FIS12 category list",
  parent_category_id: "Id of the parent category",
  items: "Loan items",
  "items.id": "Item id",
  parent_item_id: "Id of the catalog item this offer belongs to",
  category_ids: "Category ids of the item",
  fulfillment_ids: "Fulfillment ids of the item",
  matched: "Whether the item matches the search",
  recommended: "Whether the lender recommends the item",
  xinput: "Form the borrower fills in, or the status of the form",
  head: "Header of the form",
  "head.descriptor.code": "Form code",
  index: "Position of this form among the lender's forms",
  min: "Index of the first form",
  cur: "Index of the current form",
  max: "Index of the last form",
  headings: "Form headings",
  form: "Form",
  "form.id": "Form id",
  data: "Form fields (on_search, with their types) or form values (select)",
  mime_type: "Format of the form or document",
  resubmit: "Whether the form can be submitted again",
  multiple_sumbissions: "Whether the form can be submitted more than once",
  required: "Whether the form must be filled in",
  form_response: "Status of the form submission",
  "form_response.status": "Form status. OFFLINE_PENDING while the offline step is open",
  submission_id: "Submission id of the form",
  fulfillments: "Fulfillment of the loan: journey type, state and steps",
  "fulfillments.id": "Fulfillment id",
  "fulfillments.type": "Journey type: ONLINE (single redirection), SEMI_ONLINE (offline journey) or DEDUPE",
  state: "State of the loan",
  "state.descriptor.code": "Loan state",
  customer: "Borrower details for the dedupe check",
  person: "Borrower",
  dob: "Date of birth of the borrower",
  creds: "Credentials of the borrower",
  "creds.id": "Credential number, for example the PAN",
  "creds.type": "Credential type",
  contact: "Contact of the borrower",
  phone: "Phone number of the borrower",
  email: "Email of the borrower",
  stops: "Steps of the loan journey, linked by parent_stop_id",
  "stops.id": "Step id",
  parent_stop_id: "Id of the previous step",
  "stops.type": "Step type",
  instructions: "Status and method of the step",
  "instructions.code": "Step status: PENDING, IN_PROGRESS, COMPLETED or FAILED",
  price: "Amount",
  currency: "Currency, INR",
  value: "Value",
  "price.value": "Amount in INR",
  quote: "Offer quote of the loan",
  "quote.id": "Quote id",
  breakup: "Breakup of the quote",
  title: "Breakup line, from the enum list",
  payments: "Payments of the loan: disbursal, instalments and servicing payments",
  "payments.id": "Payment id",
  "payments.type": "Payment type",
  status: "Status",
  "payments.status": "Payment status",
  "order.status": "Order status",
  params: "Payment details",
  amount: "Amount in INR",
  bank_account_number: "Bank account number, masked",
  bank_code: "Bank code (IFSC), masked",
  time: "Time of the payment",
  label: "Payment label",
  range: "Due date of the instalment",
  start: "Start of the due date",
  end: "End of the due date",
  documents: "Loan documents",
  order: "Order",
  created_at: "Time the order was created",
  updated_at: "Time the order was last updated",
  update_target: "Part of the order to update. Always payments",
  error: "Reason the request could not be served",
  "error.code": "Error code, from the PL error codes",
  "error.message": "Readable error message",
};
function describe(p) {
  const parts = p.split(".");
  for (let n = Math.min(3, parts.length); n >= 1; n--) {
    const key = parts.slice(-n).join(".");
    if (D[key]) return D[key];
  }
  return null;
}

// ---- Allowed values from the enum file ----
function enumAt(action, p) {
  let node = enumFile[action];
  for (const k of p) { if (!node || typeof node !== "object") return null; node = node[k]; }
  return Array.isArray(node) && node.every((x) => x && x.code !== undefined) ? node.map((x) => x.code) : null;
}
// ---- Personal details rules from the forms doc ----
const formRules = {};
for (const line of fs.readFileSync(path.join(C, "docs/common-forms-fields.md"), "utf8").split("\n")) {
  const c = line.split(/(?<!\\)\|/).map((x) => x.trim());
  if (c[2] === "PERSONAL_INFORMATION") formRules[c[1]] = { type: c[4], required: c[5] === "true", regex: c[6].replace(/^`|`$/g, "").replace(/\\\|/g, "|"), en: c[7].replace(/\\\|/g, "|"), fmt: c[8] };
}
// ---- Tag descriptions from the tags file ----
const tagDesc = {};
(function walk(o) {
  if (Array.isArray(o)) return o.forEach(walk);
  if (o && typeof o === "object") {
    if (o.code && o.description && !tagDesc[o.code]) tagDesc[o.code] = String(o.description).replace(/\s+/g, " ").trim();
    for (const k of Object.keys(o)) walk(o[k]);
  }
})(tagsFile);

const BAP_ACTIONS = new Set(["search", "select", "update"]);
const typeOf = (v) => (Array.isArray(v) ? "array" : v === null ? "string" : typeof v === "object" ? "object" : typeof v);

// Merge examples into a tree with presence counts.
function mergeTree(docs) {
  const node = () => ({ count: 0, parentCount: 0, children: {}, values: [], type: null, isTags: false, tags: {} });
  const root = node();
  function visit(n, val) {
    n.count++;
    const t = typeOf(val);
    n.type = n.type || t;
    if (t === "array") {
      if (val.every((x) => typeof x !== "object")) { n.values.push(...val); return; }
      n.items = n.items || node();
      for (const it of val) visit(n.items, it);
      return;
    }
    if (t === "object") {
      for (const k of Object.keys(val)) {
        n.children[k] = n.children[k] || node();
        if (k === "tags") { n.children[k].isTags = true; n.children[k].count++; visitTags(n.children[k], val[k], n.count); continue; }
        visit(n.children[k], val[k]);
      }
      for (const k of Object.keys(n.children)) n.children[k].parentCount = n.count;
      return;
    }
    n.values.push(val);
  }
  function visitTags(n, tags) {
    for (const g of tags) {
      const code = g.descriptor.code;
      const e = (n.tags[code] = n.tags[code] || { count: 0, list: {}, display: g.display });
      e.count++;
      for (const it of g.list || []) {
        const c = it.descriptor.code;
        const l = (e.list[c] = e.list[c] || { count: 0, values: [] });
        l.count++;
        l.values.push(it.value);
      }
    }
  }
  for (const d of docs) visit(root, d);
  return root;
}

function fmtValues(vals) {
  const u = [...new Set(vals.map(String))];
  return u.length ? u[0] : "--";
}
// Display-only fields are optional in beckn, whatever the examples send.
const ALWAYS_OPTIONAL = new Set(["images", "size_type", "short_desc", "long_desc", "matched", "recommended", "index", "min", "cur", "max"]);
const reqOf = (k, n) => (ALWAYS_OPTIONAL.has(k) ? "OPTIONAL" : n.count >= n.parentCount ? "MANDATORY" : "OPTIONAL");
function leafRule(action, p, n, owner) {
  const dotted = p.join(".");
  let required = reqOf(p[p.length - 1], n);
  const allowed = enumAt(action, p.filter((k) => k !== "items" || true));
  let usage = fmtValues(n.values);
  if (allowed) usage = allowed.join(" | ");
  let description = describe(dotted) || `${p[p.length - 1]} of ${p[p.length - 2] || "message"}`;
  // Personal details form fields
  const i = p.indexOf("data");
  if (i > -1 && p[i - 1] === "form" && i === p.length - 2) {
    const r = formRules[p[p.length - 1]];
    if (r) {
      required = r.required ? "MANDATORY" : "OPTIONAL";
      description = `Personal details field ${p[p.length - 1]}${r.fmt ? ` (${r.fmt})` : ""}. Required in the form: ${r.required ? "yes" : "no"}` + (r.regex !== "-" ? `. Regex: ${r.regex}` : "") + (r.en !== "-" ? `. Values: ${r.en}` : "");
      usage = fmtValues(n.values);
    }
  }
  return { required, type: n.type, owner, usage, description };
}
function build(action, n, p, owner) {
  const out = {};
  for (const [k, c] of Object.entries(n.children)) {
    const cp = [...p, k];
    if (c.isTags) {
      const tagsOut = {};
      for (const [code, g] of Object.entries(c.tags)) {
        const list = {};
        for (const [lc, l] of Object.entries(g.list)) {
          list[lc] = { required: l.count >= g.count ? "MANDATORY" : "OPTIONAL", type: "string", owner, usage: fmtValues(l.values), description: tagDesc[lc] || lc };
        }
        tagsOut[code] = { required: g.count >= c.count ? "MANDATORY" : "OPTIONAL", type: "object", owner, usage: "--", description: tagDesc[code] || code, list };
      }
      out[k] = tagsOut;
      continue;
    }
    // In on_search the form data holds field definitions ({type: ...}); treat each field as one leaf.
    const isFormFieldDefs = action === "on_search" && p[p.length - 1] === "form" && k === "data";
    const target = c.type === "array" && c.items ? c.items : c;
    if (isFormFieldDefs) {
      const sub = {};
      for (const [fk, fc] of Object.entries(c.children)) {
        const r = formRules[fk];
        sub[fk] = { required: "MANDATORY", type: "object", owner, usage: `type: ${fmtValues(fc.children.type.values)}`, description: `Field definition for ${fk}, with its type. ${r ? `Required in the form: ${r.required ? "yes" : "no"}` : ""}`.trim() };
      }
      sub._description = { required: c.count >= c.parentCount ? "MANDATORY" : "OPTIONAL", type: "object", owner, usage: "--", description: describe([...cp].join(".")) };
      out[k] = sub;
      continue;
    }
    if (Object.keys(target.children).length) {
      const sub = build(action, target, cp, owner);
      if (c.type === "array" && c.items) {
        // presence of the array itself
      }
      sub._description = { required: reqOf(k, c), type: c.type, owner, usage: "--", description: describe(cp.join(".")) || `${k}` };
      out[k] = sub;
    } else {
      const leaf = leafRule(action, cp, c, owner);
      out[k] = leaf;
    }
  }
  return out;
}
// Children of array items get parentCount from the item visits.
function fixArrayParents(n) {
  if (n.items) {
    for (const k of Object.keys(n.items.children)) n.items.children[k].parentCount = n.items.count;
    fixArrayParents(n.items);
  }
  for (const c of Object.values(n.children)) fixArrayParents(c);
}

const outputs = {};
const attrIndex = {};
const exampleIndex = {};
for (const [set, def] of Object.entries(SETS)) {
  const attrSet = {};
  const exSet = {};
  for (const [action, files] of Object.entries(def)) {
    if (action === "summary") continue;
    const docs = files.map((f) => load(f));
    const tree = mergeTree(docs);
    fixArrayParents(tree);
    const owner = BAP_ACTIONS.has(action) ? "BAP" : "BPP";
    attrSet[action] = build(action, tree, [], owner);
    exSet[action] = { examples: files.map((f) => ({ summary: path.basename(f, ".yaml"), description: path.basename(f, ".yaml").replace(/_/g, " "), value: { $ref: path.relative(path.join(C, "examples"), path.join(C, f)) } })) };
  }
  const file = set === "Personal-Loan" ? "personal-loans/index.yaml" : `personal-loans/${set.replace("Personal-Loan-", "").toLowerCase()}.yaml`;
  outputs[path.join("attributes", file)] = yaml.dump(attrSet, { lineWidth: 100, noRefs: true });
  attrIndex[set] = { attribute_set: { $ref: `./${file}` } };
  exampleIndex[set] = { summary: def.summary, description: def.summary, example_set: { $ref: `./sets/${set.replace("Personal-Loan", "personal-loan").toLowerCase()}.yaml` } };
  // example set paths are relative to examples/sets/
  for (const a of Object.keys(exSet)) for (const e of exSet[a].examples) e.value.$ref = "../" + e.value.$ref;
  outputs[path.join("examples/sets", `${set.replace("Personal-Loan", "personal-loan").toLowerCase()}.yaml`)] = yaml.dump(exSet, { lineWidth: -1 });
}
outputs["attributes/index.yaml"] = yaml.dump(attrIndex);
outputs["examples/index.yaml"] = yaml.dump(exampleIndex, { lineWidth: -1 });

// Files whose committed content differs from what the examples produce.
function outOfSync() {
  return Object.entries(outputs)
    .filter(([file, content]) => !fs.existsSync(path.join(C, file)) || fs.readFileSync(path.join(C, file), "utf8") !== content)
    .map(([file]) => file);
}
function writeAll() {
  for (const [file, content] of Object.entries(outputs)) {
    fs.mkdirSync(path.dirname(path.join(C, file)), { recursive: true });
    fs.writeFileSync(path.join(C, file), content);
  }
}
module.exports = { outOfSync };

if (require.main === module) {
  if (process.argv.includes("--check")) {
    const stale = outOfSync();
    if (stale.length) {
      console.error(`[attributes] out of date: ${stale.join(", ")}. Run node attributes/generate.js`);
      process.exit(1);
    }
    console.log("[attributes] field rules match the examples.");
  } else {
    writeAll();
    console.log(`[attributes] wrote ${Object.keys(outputs).length} files.`);
  }
}
