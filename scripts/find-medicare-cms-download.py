#!/usr/bin/env python3
"""Find the latest official Medicare Part D source ZIP; does NOT download the multi-GB ZIP."""
import json,urllib.request
CATALOG='https://data.cms.gov/data.json'
TITLE='Monthly Prescription Drug Plan Formulary and Pharmacy Network Information'
with urllib.request.urlopen(CATALOG,timeout=30) as resp: catalog=json.load(resp)
series=next(x for x in catalog['datasetSeries'] if x['title']==TITLE)
latest=series['last']['@id']
dataset=next(x for x in catalog['dataset'] if x['@id']==latest)
dist=next(x for x in dataset['distribution'] if x.get('mediaType')=='application/zip')
print('Latest published CMS Medicare source:')
print(dataset['title'])
print('Official ZIP URL:',dist['downloadURL'])
print('The Medicare Part D ZIP can be multiple gigabytes; NOT imported into this lightweight MVP.')
