import json, sys, torch
from transformers import AutoModelForCausalLM, AutoTokenizer
name = 'Qwen/Qwen2.5-Coder-0.5B-Instruct'
tok = AutoTokenizer.from_pretrained(name)
model = AutoModelForCausalLM.from_pretrained(name, torch_dtype=torch.float32)
cases = json.load(open(sys.argv[1]))
out = []
for c in cases:
    ids = tok.apply_chat_template(c['messages'], add_generation_prompt=True, return_tensors='pt', return_dict=True)['input_ids']
    res = {'id': c['id'], 'prompt_tokens': ids.shape[1]}
    for label, sample in (('greedy', False), ('sample', True)):
        torch.manual_seed(1)
        g = model.generate(ids, max_new_tokens=48, do_sample=sample, temperature=0.8, top_p=0.9, repetition_penalty=1.1)
        res[label] = tok.decode(g[0][ids.shape[1]:], skip_special_tokens=True)
    out.append(res)
    print('::notice title=' + c['id'] + '::' + json.dumps(res, ensure_ascii=False).replace('%', '%25').replace('\n', '%0A'))
