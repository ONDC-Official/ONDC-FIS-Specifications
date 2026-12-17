"""Dependency-free checks for the proposed profile; not a full ONDC validator."""
import copy
import datetime
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent

def load(name):
    return json.loads((ROOT / (name + '.yaml')).read_text())

def validate(data):
    schema = json.loads((ROOT / 'forms/gold-application.schema.json').read_text())
    assert set(schema['required']) <= set(data)
    assert any(set(option['required']) <= set(data) for option in schema['anyOf'])
    assert set(data) <= set(schema['properties'])
    for key, wrapped in data.items():
        assert set(wrapped) == {'value'}
        value = wrapped['value']
        rule = schema['properties'][key]['properties']['value']
        assert isinstance(value, str)
        assert len(value) >= rule.get('minLength', 0)
        if 'pattern' in rule:
            assert re.fullmatch(rule['pattern'], value)
        if rule.get('format') == 'date':
            datetime.date.fromisoformat(value)

if __name__ == '__main__':
    data = load('search-offer')['message']['intent']['provider']['items'][0]['xinput']['form']['data']
    validate(data)
    validate({k: v for k, v in data.items() if k != 'mobileNumber'})
    validate({k: v for k, v in data.items() if k != 'pan'})
    try:
        validate({k: v for k, v in data.items() if k not in {'pan', 'mobileNumber'}})
    except AssertionError:
        pass
    else:
        raise AssertionError('accepted application without mobileNumber or pan')
    validate(dict(data, pan={'value': 'ABCDE1234F'}, dateOfBirth={'value': '1990-01-01'}))
    for field, value in [('pincode', '000000'), ('goldWeightGrams', '0'), ('goldWeightGrams', '-1'), ('goldWeightGrams', '1.0001'), ('mobileNumber', 'abc'), ('dateOfBirth', '1990-02-30')]:
        invalid = copy.deepcopy(data)
        invalid[field] = {'value': value}
        try:
            validate(invalid)
        except (AssertionError, ValueError):
            pass
        else:
            raise AssertionError(('accepted invalid field', field, value))
    for grams in ['0.001', '0.01', '0.1', '1', '20.125']:
        validate(dict(data, goldWeightGrams={'value': grams}))
    docs = {p.stem: json.loads(p.read_text()) for p in ROOT.glob('*.yaml') if p.stem != 'index'}
    for name, doc in docs.items():
        c = doc['context']
        assert c['domain'] == 'ONDC:FIS12:SL' and c['version'] == '2.3.0'
        assert c['transaction_id'] == load('search-master')['context']['transaction_id']
        expected = '_'.join(name.split('-')[:2]) if name.startswith('on-') else name.split('-')[0]
        assert c['action'] == expected
    for request, callback in [('search-master','on-search-master'), ('search-offer','on-search-offer'), ('select','on-select'), ('init','on-init'), ('confirm','on-confirm'), ('status','on-status-appraisal')]:
        assert docs[request]['context']['message_id'] == docs[callback]['context']['message_id']
    provider = docs['on-search-offer']['message']['catalog']['providers'][0]
    offer = provider['items'][1]
    assert offer['parent_item_id'] == provider['items'][0]['id']
    assert offer['location_ids'] == [provider['locations'][0]['id']]
    assert docs['select']['message']['order']['items'][0]['location_ids'] == offer['location_ids']
    assert provider['fulfillments'][0]['stops'][0]['location']['id'] == offer['location_ids'][0]
    assert docs['on-search-no-offer']['message']['catalog']['providers'][0]['items'] == []
    for name, state, status in [('on-status-appraisal','PENDING','ACTIVE'), ('on-status-disbursed','DISBURSED','ACTIVE'), ('on-status-rejected','REJECTED','CANCELLED')]:
        order = docs[name]['message']['order']
        assert order['id'] == 'GOLD_ORDER_1' and order['status'] == status
        assert order['fulfillments'][0]['state']['descriptor']['code'] == state
    rejected = docs['on-status-rejected']['message']['order']
    assert 'quote' not in rejected and 'NET_DISBURSED_AMOUNT' not in json.dumps(rejected)
    assert rejected['fulfillments'][0]['state']['descriptor']['short_desc']
    final = docs['on-status-disbursed']['message']['order']
    assert final['quote']['price'] == final['quote']['breakup'][0]['price']
    for path in [ROOT / 'index.yaml', ROOT.parent.parent / 'flows/gold-loan/offline-journey.yaml']:
        for ref in re.findall(r'"\$ref": "([^"]+)"', path.read_text()):
            assert (path.parent / ref).is_file(), ref
    print(f'PASS: {len(docs)} wire examples; field positive/negative cases; IDs, outcomes and local references')
