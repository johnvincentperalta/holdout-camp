#!/usr/bin/env python3
"""Make the public web folder: site.py OUT_DIR. Run after build_all.sh (or with its outputs present)."""
import os, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
page = open(os.path.join(ROOT, 'proto/holdout.html'), encoding='utf-8').read()
head = ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<style>html,body{margin:0}[hidden]{display:none!important}</style></head><body>\n')
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(head + page + '</body></html>\n')
with zipfile.ZipFile(os.path.join(out, 'assets.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    for top in ('out', 'characters_out'):
        for folder, _, files in os.walk(os.path.join(ROOT, top)):
            for f in sorted(files):
                p = os.path.join(folder, f); z.write(p, os.path.relpath(p, ROOT))
open(os.path.join(out, '.nojekyll'), 'w').close()
