const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const loadExample = require("../load-flow-example");

function checkTags(tags, rules, field, errors) {
  const entries = Array.isArray(tags) ? tags : [];
  const seen = new Set();
  for (const entry of entries) {
    const code = entry?.descriptor?.code;
    if (!code) continue;
    if (seen.has(code)) errors.push(`${field} contains duplicate ${code} tag`);
    seen.add(code);
  }
  for (const [code, rule] of Object.entries(rules)) {
    const tag = entries.find((entry) => entry?.descriptor?.code === code);
    const tagPath = `${field}.${code}`;
    if (!tag && rule.required === "MANDATORY") {
      errors.push(`${tagPath} is required`);
    } else if (tag) {
      if (rule.type && !matchesType(tag.list ?? tag.value, rule.type)) {
        errors.push(`${tagPath} must be ${rule.type}`);
      }
      if (rule.required === "MANDATORY" && !rule.list && isEmpty(tag.value)) {
        errors.push(`${tagPath}.value is required`);
      } else if (rule.list) {
        checkTags(tag.list, rule.list, `${tagPath}.list`, errors);
      } else if (tag.value != null && rule.type && !matchesType(tag.value, rule.type)) {
        errors.push(`${tagPath}.value must be ${rule.type}`);
      }
    }
  }
}

function isEmpty(value) {
  return value == null || (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0);
}

function matchesType(value, type) {
  if (type === "array") return Array.isArray(value);
  if (type === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
  if (type === "integer") return Number.isInteger(value);
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  return typeof value === type;
}

function checkValueType(value, rule, field, errors) {
  const metadata = rule._description ?? rule;
  if (metadata.type && !matchesType(value, metadata.type)) errors.push(`${field} must be ${metadata.type}`);
}

function checkFields(value, rules, parent, errors) {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => checkFields(entry, rules, `${parent}[${index}]`, errors));
    return;
  }
  if (!value || typeof value !== "object") return;

  for (const [key, rule] of Object.entries(rules)) {
    if (key === "_description") continue;
    const field = parent ? `${parent}.${key}` : key;
    if (key === "tags") {
      if (value.tags != null) checkValueType(value.tags, rule, field, errors);
      checkTags(value.tags, rule, field, errors);
    } else if (!Object.hasOwn(value, key) || value[key] == null) {
      if ((rule._description ?? rule).required === "MANDATORY") {
        errors.push(`${field} is required`);
      }
    } else {
      checkValueType(value[key], rule, field, errors);
      if (isEmpty(value[key]) && (rule._description ?? rule).required === "MANDATORY") {
        errors.push(`${field} is required`);
      }
      if (typeof rule.required !== "string") checkFields(value[key], rule, field, errors);
    }
  }
}

function isOfferRequest(order) {
  return (order?.fulfillments ?? []).some((fulfillment) =>
    ["ONLINE", "SEMI_ONLINE"].includes(fulfillment.type)
  ) || (order?.items ?? []).some((item) => item.xinput?.form?.data);
}

// Step statuses of Personal Loan 2.3.0 (stops[].instructions.code).
// The 2.0.3 statuses, for example SUCCESSFUL, are not allowed.
const STEP_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED", "FAILED"];

function checkStepStatuses(doc, errors) {
  const fulfillments = [
    ...(doc.message?.order?.fulfillments ?? []),
    ...(doc.message?.catalog?.providers ?? []).flatMap((provider) => provider.fulfillments ?? []),
  ];
  for (const fulfillment of fulfillments) {
    for (const stop of fulfillment.stops ?? []) {
      const status = stop.instructions?.code;
      if (status != null && !STEP_STATUSES.includes(status)) {
        errors.push(`Step ${stop.type} has status ${status}; allowed: ${STEP_STATUSES.join(", ")}`);
      }
    }
  }
}

function checkScenario(doc, errors) {
  const action = doc.context.action;
  const order = doc.message?.order;
  checkStepStatuses(doc, errors);
  if (["on_select", "on_update"].includes(action) && !order && !doc.error) {
    errors.push(`${action} requires an order or an error`);
  }
  if (action === "on_select" && order && doc.error) {
    errors.push("on_select must contain either an order or an error, not both");
  }
  if (action === "on_update" && order && doc.error && doc.error.code !== "80213") {
    errors.push("on_update may include both an order and an error only for payment completion failure 80213");
  }
  if (action === "on_update" && !order && doc.error?.code !== "80212") {
    errors.push("An on_update without an order must report payment initiation failure 80212");
  }
  if (!order) return;

  if (action === "on_status") {
    const states = (order.fulfillments ?? []).map((fulfillment) => fulfillment.state?.descriptor?.code);
    if (states.includes("REJECTED")) {
      if (isEmpty(doc.error?.code)) errors.push("A rejected journey requires error.code");
      const failedJourneyStep = (order.fulfillments ?? []).some((fulfillment) =>
        (fulfillment.stops ?? []).some((stop) => stop.instructions?.code === "FAILED")
      );
      if (failedJourneyStep &&
          !(order.items ?? []).some((item) => item.xinput?.form_response?.status === "REJECTED")) {
        errors.push("A rejected journey requires xinput.form_response.status REJECTED");
      }
    }
    if (states.some((state) => ["DISBURSED", "COMPLETED"].includes(state)) &&
        !(order.payments ?? []).some((payment) => payment.time?.label === "INSTALLMENT")) {
      errors.push("A post-disbursal on_status requires the instalment payments");
    }
  }

  if (["on_confirm", "on_status", "on_update"].includes(action)) {
    for (const payment of order.payments ?? []) {
      const label = payment.time?.label;
      if (!["INSTALLMENT", "FORECLOSURE", "PRE_PART_PAYMENT", "MISSED_EMI_PAYMENT"].includes(label)) continue;
      if (isEmpty(payment.params?.amount)) errors.push(`${label} payment requires params.amount`);
      if (isEmpty(payment.params?.currency)) errors.push(`${label} payment requires params.currency`);
      if (action === "on_update" && label !== "INSTALLMENT" &&
          payment.status === "NOT-PAID" && !doc.error && isEmpty(payment.url)) {
        errors.push(`${label} servicing quote requires a payment URL`);
      }
      if (label === "INSTALLMENT") {
        if (isEmpty(payment.time?.range?.start)) errors.push("INSTALLMENT payment requires time.range.start");
        if (isEmpty(payment.time?.range?.end)) errors.push("INSTALLMENT payment requires time.range.end");
      }
    }
  }

  if (action === "update") {
    for (const payment of order.payments ?? []) {
      if (payment.time?.label !== "PRE_PART_PAYMENT") continue;
      if (isEmpty(payment.params?.amount)) errors.push("PRE_PART_PAYMENT requires params.amount");
      if (isEmpty(payment.params?.currency)) errors.push("PRE_PART_PAYMENT requires params.currency");
    }
  }

  if (action === "select") {
    for (const fulfillment of order.fulfillments ?? []) {
      if (fulfillment.type !== "DEDUPE") continue;
      const customer = fulfillment.customer;
      const pan = customer?.person?.creds?.find((credential) => credential.type === "PAN");
      if (isEmpty(pan?.id)) errors.push("A dedupe select requires the borrower's PAN");
      if (isEmpty(customer?.person?.dob)) errors.push("A dedupe select requires the borrower's date of birth");
      if (isEmpty(customer?.contact?.phone)) errors.push("A dedupe select requires the borrower's phone number");
    }
    if (isOfferRequest(order)) {
      const forms = (order.items ?? []).map((item) => item.xinput?.form?.data).filter(Boolean);
      if (!forms.length) errors.push("An offer-request select requires the personal details form data");
      if (forms.some((data) => data.employmentType?.value === "Salaried" && isEmpty(data.companyName?.value))) {
        errors.push("The personal details form requires companyName for Salaried borrowers");
      }
    }
  }

  if (action === "on_select" && order.quote &&
      !(order.provider?.tags ?? []).some((tag) => tag?.descriptor?.code === "LSP_INFO")) {
    errors.push("An offer reply requires LSP_INFO");
  }

  if (action === "on_confirm") {
    for (const fulfillment of order.fulfillments ?? []) {
      const state = fulfillment.state?.descriptor?.code;
      if (state != null && state !== "DISBURSED") {
        errors.push(`on_confirm is sent only at disbursal: fulfillment state must be DISBURSED, not ${state}`);
      }
    }
    const documents = new Set((order.documents ?? []).map((document) => document.descriptor?.code));
    for (const type of ["LOAN_AGREEMENT", "LOAN_CANCELLATION"]) {
      if (!documents.has(type)) errors.push(`A disbursal confirmation requires the ${type} document`);
    }
    const payments = order.payments ?? [];
    if (!payments.some((payment) => payment.time?.label === "LOAN_DISBURSMENT" && payment.status === "PAID")) {
      errors.push("A disbursal confirmation requires a PAID LOAN_DISBURSMENT payment");
    }
    if (!payments.some((payment) => payment.time?.label === "INSTALLMENT")) {
      errors.push("A disbursal confirmation requires an instalment schedule");
    }
  }
}

function checkOfferReplies(steps, file, domain) {
  const offerRequests = new Set();
  const errors = [];
  for (const [index, step] of steps.entries()) {
    if (step?.api !== "select" && step?.api !== "on_select") continue;
    const payload = loadExample(step.example?.value, file);
    if (payload?.context?.domain !== domain) continue;
    const { action, transaction_id, message_id } = payload.context;
    const key = JSON.stringify([transaction_id, message_id]);
    const order = payload.message?.order;
    const items = order?.items ?? [];
    if (action === "select" && isOfferRequest(order)) {
      offerRequests.add(key);
    }
    if (action !== "on_select" || !offerRequests.has(key) || payload.error) continue;

    if (!order?.quote) errors.push(`step ${index + 1}: an offer reply requires a loan quote`);
    if (!items.some((item) => item.xinput?.form?.mime_type === "application/html" &&
      !isEmpty(item.xinput.form.url))) {
      errors.push(`step ${index + 1}: an offer reply requires the lender's HTML redirect URL`);
    }
  }
  return errors;
}

let attributes;

module.exports = function run({ doc, used, config, file }) {
  if (!used || !doc) return [];
  if (Array.isArray(doc.steps)) return checkOfferReplies(doc.steps, file, config.domain);
  if (doc.context?.domain !== config.domain) return [];

  const attributesFile = path.join(config.root, "attributes/personal-loans/index.yaml");
  attributes ??= yaml.load(fs.readFileSync(attributesFile, "utf8"));
  const action = doc.context?.action;
  if (typeof action !== "string" || action.trim() === "") {
    return ["context.action is required"];
  }
  const rules = attributes[action];
  const errors = [];
  if (!rules) return [`context.action ${action} has no Personal Loan field rules`];
  checkFields(doc, rules, "", errors);
  checkScenario(doc, errors);
  return errors;
};
