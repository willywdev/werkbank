import { readFileSync } from 'node:fs'
import { AutoModelForCausalLM, AutoTokenizer } from '@huggingface/transformers'
const [id, dtype] = process.argv.slice(2)
const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url)))
const tokenizer = await AutoTokenizer.from_pretrained(id)
const model = await AutoModelForCausalLM.from_pretrained(id, { dtype, device: 'cpu' })
for (const c of cases) {
  const inputs = tokenizer.apply_chat_template(c.messages, { add_generation_prompt: true, return_dict: true })
  const out = await model.generate({ ...inputs, max_new_tokens: 40, do_sample: false, repetition_penalty: 1.1 })
  const text = tokenizer.batch_decode(out.slice(null, [inputs.input_ids.dims[1], null]), { skip_special_tokens: true })[0]
  console.log(`::notice title=${id} ${c.id}::` + JSON.stringify({ model: id, id: c.id, text }).replace(/%/g, '%25').replace(/\n/g, '%0A'))
}
