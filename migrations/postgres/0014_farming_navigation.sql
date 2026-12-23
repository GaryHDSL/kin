-- Add the Farming parent menu and its submenu links to the database-managed navigation.
BEGIN;

INSERT INTO site_navigation(id,menu_key,label,url,target,parent_id,sort_order,is_active) VALUES
  ('kin-nav-farming','main','FARMING','#','_self',NULL,80,TRUE),
  ('kin-nav-farming-chicken','main','Chicken nesting houses','chicken-nesting-houses.html','_self','kin-nav-farming',10,TRUE),
  ('kin-nav-farming-livestock','main','Livestock farming','livestock-farming.html','_self','kin-nav-farming',20,TRUE),
  ('kin-nav-farming-fishing','main','Fishing dams & fish farming','fishing-dams.html','_self','kin-nav-farming',30,TRUE),
  ('kin-nav-farming-machinery','main','Agricultural machinery','agricultural-machinery.html','_self','kin-nav-farming',40,TRUE)
ON CONFLICT(id) DO UPDATE SET
  menu_key=EXCLUDED.menu_key,
  label=EXCLUDED.label,
  url=EXCLUDED.url,
  target=EXCLUDED.target,
  parent_id=EXCLUDED.parent_id,
  sort_order=EXCLUDED.sort_order,
  is_active=EXCLUDED.is_active,
  updated_at=now();

COMMIT;
