const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

function toPaise(value, field) {
  const match = typeof value === "string" && /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) {
    throw new Error(`${field} must be an INR amount with at most two decimal places.`);
  }
  const [, sign, rupees, paise = ""] = match;
  const amount = BigInt(rupees) * 100n + BigInt(paise.padEnd(2, "0"));
  return sign ? -amount : amount;
}

function toPaiseWithUnit(value, field) {
  return toPaise(typeof value === "string" && /^(.+) INR$/.exec(value)?.[1], field);
}

function validatePartPayment(payment, originalOrder) {
  const amount = toPaise(payment.params?.amount, "Part-payment amount");
  if (payment.params.currency !== "INR" || amount <= 0n) {
    throw new Error("Part-payment amount must be positive and in INR.");
  }
  // A standalone request cannot establish the EMI without the lender's order.
  if (!originalOrder) return;

  const installmentAmount = originalOrder.items
    ?.flatMap((item) => item.tags ?? [])
    .find((tag) => tag.descriptor?.code === "LOAN_INFO")
    ?.list?.find((tag) => tag.descriptor?.code === "INSTALLMENT_AMOUNT")?.value;
  const installment = toPaiseWithUnit(installmentAmount, "INSTALLMENT_AMOUNT");
  if (installment <= 0n || amount % installment !== 0n) {
    throw new Error("Part-payment amount must be a positive whole multiple of INSTALLMENT_AMOUNT in INR.");
  }
}

function validateForeclosure(payment) {
  const payoff = toPaise(payment.params?.amount, "Foreclosure payment amount");
  if (payment.params.currency !== "INR" || payoff < 0n) {
    throw new Error("Foreclosure payment amount must be non-negative and in INR.");
  }
  const components = payment.tags?.find((tag) => tag.descriptor?.code === "BREAKUP")?.list;
  if (!components?.length) return;

  // The payment's breakup identifies what is payable now. Order and quote
  // totals can include amounts outside that payment and use other pricing rules.
  const expectedPayoff = components.reduce(
    (sum, item) => sum + toPaiseWithUnit(item.value, item.descriptor?.code ?? "Foreclosure breakup amount"),
    0n
  );
  if (payoff !== expectedPayoff) {
    throw new Error("Foreclosure payment amount must equal its payment breakup total.");
  }
}

// Flow steps can embed an example or reference a YAML file relative to the flow.
function loadExample(value, file) {
  if (!value?.$ref) return value;

  const [target, fragment] = value.$ref.split("#");
  const exampleFile = target ? path.resolve(path.dirname(file), target) : file;
  const example = yaml.load(fs.readFileSync(exampleFile, "utf8"));
  if (!fragment) return example;

  return decodeURIComponent(fragment).slice(1).split("/").reduce((node, key) => {
    return node?.[key.replace(/~1/g, "/").replace(/~0/g, "~")];
  }, example);
}

module.exports = function run({ file, doc, used, config }) {
  if (!used || !Array.isArray(doc?.steps)) return [];

  const errors = [];
  const disbursals = new Map();
  for (const [index, step] of doc.steps.entries()) {
    if (!["on_confirm", "update", "on_update"].includes(step?.api)) continue;

    try {
      const payload = loadExample(step.example?.value, file);
      if (payload?.context?.domain !== config.domain) continue;
      const order = payload.message?.order;
      if (!order?.id) continue;
      const loan = JSON.stringify([payload.context.transaction_id, order.id]);

      if (step.api === "on_confirm") disbursals.set(loan, order);

      for (const payment of order.payments ?? []) {
        const label = payment.time?.label;
        if (step.api === "update" && label === "PRE_PART_PAYMENT") {
          validatePartPayment(payment, disbursals.get(loan));
        } else if (step.api === "on_update" && label === "FORECLOSURE") {
          validateForeclosure(payment);
        }
      }
    } catch (error) {
      errors.push(`step ${index + 1} (${step.api}): ${error.message.split("\n")[0]}`);
    }
  }
  return errors;
};
