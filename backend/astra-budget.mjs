export const ASTRA_MODEL = 'gpt-6.2-astra';
export const MAX_OUTPUT = 3000;
const MAX_INPUT = 64000;
const WARN_AT = 4_000_000;
const amount = (input, output) => input * 8 + output * 40; // microdólares, sem descontos de cache
const valid = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= max;

export const reserveAmount = (input) => {
  if (!valid(input, MAX_INPUT - 1024) || input === 0) return null;
  return amount(input + 1024, MAX_OUTPUT);
};

export async function runAstra({payload, post, reserve, settle}) {
  const count = await post('/input_tokens', payload);
  if (!count.ok) return {failure:'count'};
  const held = reserveAmount((await count.json()).input_tokens);
  if (held === null) return {failure:'size'};
  const hold = await reserve(held);
  if (!hold) return {failure:'budget'};
  // On timeout, network errors, or unknown usage, keep the full reservation.
  // No automatic retries: the provider may have processed the first call.
  const result = await post('', {...payload,store:false,service_tier:'default',truncation:'disabled',
    reasoning:{effort:'high'},max_output_tokens:MAX_OUTPUT});
  if (!result.ok) return {failure:'provider'};
  const output = await result.json();
  const {input_tokens:input,output_tokens:outputCount} = output.usage || {};
  let total = hold.committed;
  if (valid(input, 922000) && valid(outputCount, 128000) && input > 0) {
    const observed = input > 272000 ? input * 16 + outputCount * 60 : amount(input, outputCount);
    // If a provider measurement exceeds the estimate, record the full charge.
    total = await settle(hold.id, observed);
  }
  return {output, warning: total >= WARN_AT};
}
