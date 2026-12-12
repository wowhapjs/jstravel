#!/usr/bin/env python3
"""Non-destructive source patch for the travel API; leaves all database records intact."""
import ast, pathlib, re, sys
src, dst = map(pathlib.Path,sys.argv[1:3])
s=src.read_text()
pattern=r'(?ms)^ def catalog\(c,tid\):\n.*?(?=^ def handler\(base\):)'
replacement=""" def catalog(c,tid,compact=False):
  if not re.fullmatch('[A-Z]{2}',c):raise ValueError('Invalid country')
  t=lit(tid) if tid else 'NULL'
  meta="c.metadata"
  visit="COALESCE(tc.visit,'{}'::jsonb)"
  if compact:
   meta="jsonb_strip_nulls(jsonb_build_object('name',c.metadata->'name','english',c.metadata->'english','localName',c.metadata->'localName','center',c.metadata->'center','date',c.metadata->'date','tab_order',c.metadata->'tab_order','sort_order',c.metadata->'sort_order','travelOrder',c.metadata->'travelOrder'))"
   visit="jsonb_strip_nulls(jsonb_build_object('date',tc.visit->'date'))"
  order="(tc.trip_id IS NULL),tc.ordinal NULLS LAST,CASE WHEN c.metadata->>'tab_order' ~ '^[0-9]{1,9}$' THEN (c.metadata->>'tab_order')::int WHEN c.metadata->>'sort_order' ~ '^[0-9]{1,9}$' THEN (c.metadata->>'sort_order')::int WHEN c.metadata->>'travelOrder' ~ '^[0-9]{1,9}$' THEN (c.metadata->>'travelOrder')::int ELSE NULL END NULLS LAST,c.slug"
  return {'country_code':c,'cities':rows("SELECT COALESCE(jsonb_agg(jsonb_build_object('slug',c.slug,'metadata',"+meta+",'visit',"+visit+",'in_trip',tc.trip_id IS NOT NULL) ORDER BY "+order+"),'[]'::jsonb) FROM cities c LEFT JOIN trip_cities tc ON tc.country_code=c.country_code AND tc.city_slug=c.slug AND tc.trip_id="+t+" WHERE c.country_code="+lit(c)+";")}
"""
s,n=re.subn(pattern,lambda m:replacement,s)
assert n==1,"Unexpected catalog source; refusing to patch"
old="if u.path=='/api/city-catalog':return self.reply(catalog(c,p.get('trip',[None])[0]))"
new="if u.path=='/api/city-catalog':return self.reply(catalog(c,p.get('trip',[None])[0],p.get('compact',['0'])[0]=='1'))"
assert s.count(old)==1,"Unexpected catalog route; refusing to patch"
s=s.replace(old,new)
ast.parse(s)
dst.write_text(s)
print('CATALOG_API_SOURCE_OK')
