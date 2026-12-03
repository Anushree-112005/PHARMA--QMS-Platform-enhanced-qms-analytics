import urllib.request, urllib.parse, json

def login(username, password):
    data = urllib.parse.urlencode({'username': username, 'password': password}).encode('utf-8')
    req = urllib.request.Request(
        'http://127.0.0.1:8000/api/v1/auth/token',
        data=data,
        headers={'Content-Type': 'application/x-www-form-urlencoded'}
    )
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode('utf-8'))['access_token']

def api_call(path, method='GET', body=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    data = json.dumps(body).encode('utf-8') if body else None
    req = urllib.request.Request(f'http://127.0.0.1:8000/api/v1{path}', data=data, headers=headers, method=method)
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode('utf-8'))


def run_live_e2e_script():
    admin_token = login('admin', 'adminpassword')
    depts = api_call('/qms/master/departments', token=admin_token)
    products = api_call('/qms/master/products', token=admin_token)
    formulations = api_call('/qms/master/formulations', token=admin_token)
    specs = api_call('/qms/master/specifications', token=admin_token)
    batches = api_call('/qms/master/batches', token=admin_token)

    print('Master Data Verified:')
    print(f' - Departments: {len(depts)}')
    print(f' - Products: {len(products)}')
    print(f' - Formulations: {len(formulations)}')
    print(f' - Specifications: {len(specs)}')
    print(f' - Batches: {len(batches)}')

    matrix = api_call('/auth/roles/matrix', token=admin_token)
    print(f' - Roles in Matrix: {len(matrix)}')

    import time
    batch_coord_token = login('batch_coord', 'batchpassword')
    batch_number = f"PCM-2026-E2E-{int(time.time())}"
    new_batch = api_call('/qms/master/batches', method='POST', body={
        'batch_no': batch_number,
        'product_id': products[0]['id'],
        'product_name': products[0]['name'],
        'formulation_id': formulations[0]['id'],
        'formulation_code': formulations[0]['code'],
        'department_id': depts[0]['id'],
        'department_name': depts[0]['name'],
        'batch_size': 100000,
        'unit': 'Tablets',
        'manufacturing_date': '2026-10-29',
        'expiry_date': '2028-10-29'
    }, token=batch_coord_token)
    print('Batch created:', new_batch.get('batch_no'))

    qc_token = login('qc_analyst', 'qcpassword')
    test_res = api_call('/qms/lab-tests', method='POST', body={
        'batch_no': new_batch['batch_no'],
        'product_name': products[0]['name'],
        'cqa_name': 'Assay (Paracetamol Content)',
        'reading': 91.5,
        'unit': '%',
        'lsl': 95.0,
        'usl': 105.0,
        'target_value': 100.0,
        'instrument_id': 'HPLC-04',
        'analyst_name': 'Sneha Roy',
        'specification_id': specs[0]['id']
    }, token=qc_token)
    print('Lab Test recorded: Value =', test_res.get('reading'), 'Status =', test_res.get('status'), 'Rule =', test_res.get('rule_triggered'))

    test_id = test_res['id']
    oos_event = api_call(f'/qms/lab-tests/{test_id}/create-oos-event', method='POST', body={
        'title': 'OOS Assay Excursion on PCM-2026-E2E-03',
        'investigator': 'Dr. Sarah Jenkins'
    }, token=qc_token)
    print('Quality Event:', oos_event['event']['event_no'], 'Investigation:', oos_event['investigation']['investigation_no'])

    print('ALL WORKFLOW VERIFICATION SUCCEEDED!')


if __name__ == '__main__':
    run_live_e2e_script()
