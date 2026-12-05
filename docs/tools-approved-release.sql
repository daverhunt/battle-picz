-- Deploy and verify all 100 assets before applying this transactional release.
BEGIN;
-- Existing rows and their old asset paths remain available to saved round snapshots.
UPDATE public.category_pictures SET active=false WHERE category_id='TOOLS';
INSERT INTO public.category_pictures(id,category_id,question,active) VALUES
('tools:hammer','TOOLS','{"id":"tools:hammer","a":"HAMMER","label":"HAMMER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/001-hammer.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:handsaw','TOOLS','{"id":"tools:handsaw","a":"HANDSAW","label":"HAND SAW","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/002-hand-saw.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:drill','TOOLS','{"id":"tools:drill","a":"DRILL","label":"DRILL","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/003-drill.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:screwdriver','TOOLS','{"id":"tools:screwdriver","a":"SCREWDRIVER","label":"SCREWDRIVER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/004-screwdriver.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:adjustable-spanner','TOOLS','{"id":"tools:adjustable-spanner","a":"ADJUSTABLESPANNER","label":"ADJUSTABLE SPANNER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/005-adjustable-spanner.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:pliers','TOOLS','{"id":"tools:pliers","a":"PLIERS","label":"PLIERS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/006-pliers.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:tape-measure','TOOLS','{"id":"tools:tape-measure","a":"TAPEMEASURE","label":"TAPE MEASURE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/007-tape-measure.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:spirit-level','TOOLS','{"id":"tools:spirit-level","a":"SPIRITLEVEL","label":"SPIRIT LEVEL","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/008-spirit-level.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:chisel','TOOLS','{"id":"tools:chisel","a":"CHISEL","label":"CHISEL","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/009-chisel.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:hand-plane','TOOLS','{"id":"tools:hand-plane","a":"HANDPLANE","label":"HAND PLANE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/010-hand-plane.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:hacksaw','TOOLS','{"id":"tools:hacksaw","a":"HACKSAW","label":"HACKSAW","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/011-hacksaw.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:utility-knife','TOOLS','{"id":"tools:utility-knife","a":"UTILITYKNIFE","label":"UTILITY KNIFE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/012-utility-knife.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:scraper','TOOLS','{"id":"tools:scraper","a":"SCRAPER","label":"SCRAPER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/013-scraper.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:masking-tape','TOOLS','{"id":"tools:masking-tape","a":"MASKINGTAPE","label":"MASKING TAPE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/014-masking-tape.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:duct-tape','TOOLS','{"id":"tools:duct-tape","a":"DUCTTAPE","label":"DUCT TAPE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/015-duct-tape.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:sandpaper','TOOLS','{"id":"tools:sandpaper","a":"SANDPAPER","label":"SANDPAPER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/016-sandpaper.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:wire-cutters','TOOLS','{"id":"tools:wire-cutters","a":"WIRECUTTERS","label":"WIRE CUTTERS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/017-wire-cutters.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:long-nose-pliers','TOOLS','{"id":"tools:long-nose-pliers","a":"LONGNOSEPLIERS","label":"LONG NOSE PLIERS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/018-long-nose-pliers.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:locking-pliers','TOOLS','{"id":"tools:locking-pliers","a":"LOCKINGPLIERS","label":"LOCKING PLIERS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/019-locking-pliers.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:pipe-wrench','TOOLS','{"id":"tools:pipe-wrench","a":"PIPEWRENCH","label":"PIPE WRENCH","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/020-pipe-wrench.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:socket-wrench','TOOLS','{"id":"tools:socket-wrench","a":"SOCKETWRENCH","label":"SOCKET WRENCH","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/021-socket-wrench.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:allen-keys','TOOLS','{"id":"tools:allen-keys","a":"ALLENKEYS","label":"ALLEN KEYS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/022-allen-keys.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:spanners','TOOLS','{"id":"tools:spanners","a":"SPANNERS","label":"SPANNERS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/023-spanners.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:vice','TOOLS','{"id":"tools:vice","a":"VICE","label":"VICE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/024-vice.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:clamp','TOOLS','{"id":"tools:clamp","a":"CLAMP","label":"CLAMP","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/025-clamp.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:sealant-gun','TOOLS','{"id":"tools:sealant-gun","a":"SEALANTGUN","label":"SEALANT GUN","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/026-sealant-gun.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:paint-roller','TOOLS','{"id":"tools:paint-roller","a":"PAINTROLLER","label":"PAINT ROLLER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/027-paint-roller.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:paintbrush','TOOLS','{"id":"tools:paintbrush","a":"PAINTBRUSH","label":"PAINTBRUSH","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/028-paintbrush.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:paint-tray','TOOLS','{"id":"tools:paint-tray","a":"PAINTTRAY","label":"PAINT TRAY","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/029-paint-tray.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:toolbox','TOOLS','{"id":"tools:toolbox","a":"TOOLBOX","label":"TOOLBOX","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/030-toolbox.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:tool-bag','TOOLS','{"id":"tools:tool-bag","a":"TOOLBAG","label":"TOOL BAG","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/031-tool-bag.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:work-gloves','TOOLS','{"id":"tools:work-gloves","a":"WORKGLOVES","label":"WORK GLOVES","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/032-work-gloves.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:safety-goggles','TOOLS','{"id":"tools:safety-goggles","a":"SAFETYGOGGLES","label":"SAFETY GOGGLES","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/033-safety-goggles.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:ear-defenders','TOOLS','{"id":"tools:ear-defenders","a":"EARDEFENDERS","label":"EAR DEFENDERS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/034-ear-defenders.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:dust-mask','TOOLS','{"id":"tools:dust-mask","a":"DUSTMASK","label":"DUST MASK","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/035-dust-mask.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:hard-hat','TOOLS','{"id":"tools:hard-hat","a":"HARDHAT","label":"HARD HAT","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/036-hard-hat.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:high-vis-vest','TOOLS','{"id":"tools:high-vis-vest","a":"HIGHVISVEST","label":"HIGH VIS VEST","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/037-high-vis-vest.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:workbench','TOOLS','{"id":"tools:workbench","a":"WORKBENCH","label":"WORKBENCH","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/038-workbench.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:stepladder','TOOLS','{"id":"tools:stepladder","a":"STEPLADDER","label":"STEPLADDER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/039-stepladder.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:ladder','TOOLS','{"id":"tools:ladder","a":"LADDER","label":"LADDER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/040-ladder.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:wheelbarrow','TOOLS','{"id":"tools:wheelbarrow","a":"WHEELBARROW","label":"WHEELBARROW","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/041-wheelbarrow.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:watering-can','TOOLS','{"id":"tools:watering-can","a":"WATERINGCAN","label":"WATERING CAN","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/042-watering-can.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:spade','TOOLS','{"id":"tools:spade","a":"SPADE","label":"SPADE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/043-spade.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:garden-fork','TOOLS','{"id":"tools:garden-fork","a":"GARDENFORK","label":"GARDEN FORK","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/044-garden-fork.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:secateurs','TOOLS','{"id":"tools:secateurs","a":"SECATEURS","label":"SECATEURS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/045-secateurs.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:hedge-shears','TOOLS','{"id":"tools:hedge-shears","a":"HEDGESHEARS","label":"HEDGE SHEARS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/046-hedge-shears.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:trowel','TOOLS','{"id":"tools:trowel","a":"TROWEL","label":"TROWEL","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/047-trowel.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:rake','TOOLS','{"id":"tools:rake","a":"RAKE","label":"RAKE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/048-rake.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:hoe','TOOLS','{"id":"tools:hoe","a":"HOE","label":"HOE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/049-hoe.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:loppers','TOOLS','{"id":"tools:loppers","a":"LOPPERS","label":"LOPPERS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/050-loppers.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:angle-grinder','TOOLS','{"id":"tools:angle-grinder","a":"ANGLEGRINDER","label":"ANGLE GRINDER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/051-angle-grinder.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:jigsaw','TOOLS','{"id":"tools:jigsaw","a":"JIGSAW","label":"JIGSAW","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/052-jigsaw.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:circular-saw','TOOLS','{"id":"tools:circular-saw","a":"CIRCULARSAW","label":"CIRCULAR SAW","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/053-circular-saw.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:router','TOOLS','{"id":"tools:router","a":"ROUTER","label":"ROUTER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/054-router.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:belt-sander','TOOLS','{"id":"tools:belt-sander","a":"BELTSANDER","label":"BELT SANDER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/055-belt-sander.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:orbital-sander','TOOLS','{"id":"tools:orbital-sander","a":"ORBITALSANDER","label":"ORBITAL SANDER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/056-orbital-sander.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:heat-gun','TOOLS','{"id":"tools:heat-gun","a":"HEATGUN","label":"HEAT GUN","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/057-heat-gun.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:glue-gun','TOOLS','{"id":"tools:glue-gun","a":"GLUEGUN","label":"GLUE GUN","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/058-glue-gun.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:soldering-iron','TOOLS','{"id":"tools:soldering-iron","a":"SOLDERINGIRON","label":"SOLDERING IRON","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/059-soldering-iron.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:multimeter','TOOLS','{"id":"tools:multimeter","a":"MULTIMETER","label":"MULTIMETER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/060-multimeter.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:drill-bits','TOOLS','{"id":"tools:drill-bits","a":"DRILLBITS","label":"DRILL BITS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/061-drill-bits.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:mallet','TOOLS','{"id":"tools:mallet","a":"MALLET","label":"MALLET","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/062-mallet.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:axe','TOOLS','{"id":"tools:axe","a":"AXE","label":"AXE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/063-axe.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:crowbar','TOOLS','{"id":"tools:crowbar","a":"CROWBAR","label":"CROWBAR","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/064-crowbar.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:handsaw-view-2','TOOLS','{"id":"tools:handsaw-view-2","a":"HANDSAW","label":"HAND SAW","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/065-hand-saw.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:file','TOOLS','{"id":"tools:file","a":"FILE","label":"FILE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/066-file.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:rasp','TOOLS','{"id":"tools:rasp","a":"RASP","label":"RASP","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/067-rasp.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:screws','TOOLS','{"id":"tools:screws","a":"SCREWS","label":"SCREWS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/068-screws.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:nails','TOOLS','{"id":"tools:nails","a":"NAILS","label":"NAILS","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/069-nails.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:nut-and-bolt','TOOLS','{"id":"tools:nut-and-bolt","a":"NUTANDBOLT","label":"NUT AND BOLT","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/070-nut-and-bolt.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:hinge','TOOLS','{"id":"tools:hinge","a":"HINGE","label":"HINGE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/071-hinge.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:padlock','TOOLS','{"id":"tools:padlock","a":"PADLOCK","label":"PADLOCK","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/072-padlock.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:key','TOOLS','{"id":"tools:key","a":"KEY","label":"KEY","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/073-key.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:door-handle','TOOLS','{"id":"tools:door-handle","a":"DOORHANDLE","label":"DOOR HANDLE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/074-door-handle.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:door-knob','TOOLS','{"id":"tools:door-knob","a":"DOORKNOB","label":"DOOR KNOB","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/075-door-knob.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:doorstop','TOOLS','{"id":"tools:doorstop","a":"DOORSTOP","label":"DOORSTOP","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/076-doorstop.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:plug-socket','TOOLS','{"id":"tools:plug-socket","a":"PLUGSOCKET","label":"PLUG SOCKET","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/077-plug-socket.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:light-switch','TOOLS','{"id":"tools:light-switch","a":"LIGHTSWITCH","label":"LIGHT SWITCH","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/078-light-switch.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:light-bulb','TOOLS','{"id":"tools:light-bulb","a":"LIGHTBULB","label":"LIGHT BULB","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/079-light-bulb.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:extension-lead','TOOLS','{"id":"tools:extension-lead","a":"EXTENSIONLEAD","label":"EXTENSION LEAD","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/080-extension-lead.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:plug','TOOLS','{"id":"tools:plug","a":"PLUG","label":"PLUG","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/081-plug.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:cable-reel','TOOLS','{"id":"tools:cable-reel","a":"CABLEREEL","label":"CABLE REEL","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/082-cable-reel.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:electrical-tape','TOOLS','{"id":"tools:electrical-tape","a":"ELECTRICALTAPE","label":"ELECTRICAL TAPE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/083-electrical-tape.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:cable-ties','TOOLS','{"id":"tools:cable-ties","a":"CABLETIES","label":"CABLE TIES","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/084-cable-ties.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:garden-hose','TOOLS','{"id":"tools:garden-hose","a":"GARDENHOSE","label":"GARDEN HOSE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/085-garden-hose.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:drill-view-2','TOOLS','{"id":"tools:drill-view-2","a":"DRILL","label":"DRILL","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/086-drill.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:timber','TOOLS','{"id":"tools:timber","a":"TIMBER","label":"TIMBER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/087-timber.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:brick','TOOLS','{"id":"tools:brick","a":"BRICK","label":"BRICK","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/088-brick.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:concrete-block','TOOLS','{"id":"tools:concrete-block","a":"CONCRETEBLOCK","label":"CONCRETE BLOCK","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/089-concrete-block.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:paving-slab','TOOLS','{"id":"tools:paving-slab","a":"PAVINGSLAB","label":"PAVING SLAB","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/090-paving-slab.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:timber-view-2','TOOLS','{"id":"tools:timber-view-2","a":"TIMBER","label":"TIMBER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/091-timber.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:plasterboard','TOOLS','{"id":"tools:plasterboard","a":"PLASTERBOARD","label":"PLASTERBOARD","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/092-plasterboard.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:insulation','TOOLS','{"id":"tools:insulation","a":"INSULATION","label":"INSULATION","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/093-insulation.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:tile','TOOLS','{"id":"tools:tile","a":"TILE","label":"TILE","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/094-tile.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:float','TOOLS','{"id":"tools:float","a":"FLOAT","label":"FLOAT","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/095-float.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:paint-tin','TOOLS','{"id":"tools:paint-tin","a":"PAINTTIN","label":"PAINT TIN","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/096-paint-tin.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:sealant','TOOLS','{"id":"tools:sealant","a":"SEALANT","label":"SEALANT","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/097-sealant.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:filler','TOOLS','{"id":"tools:filler","a":"FILLER","label":"FILLER","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/098-filler.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:step-stool','TOOLS','{"id":"tools:step-stool","a":"STEPSTOOL","label":"STEP STOOL","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/099-step-stool.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true),
('tools:tarpaulin','TOOLS','{"id":"tools:tarpaulin","a":"TARPAULIN","label":"TARPAULIN","pic":"🖼️","image":"assets/images/categories/tools/ai-approved/100-tarpaulin.webp","gt":7000,"gs":3800,"generated":true}'::jsonb,true)
ON CONFLICT(id) DO UPDATE SET question=excluded.question,active=excluded.active;

UPDATE public.categories SET price=20
WHERE id IN ('SPORT','LANDMARKS','TOOLS','NATURE','TECHNOLOGY','FLAGS');

CREATE OR REPLACE FUNCTION public.list_categories()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare caller uuid:=auth.uid(); result jsonb;
begin
 if caller is null then raise exception 'Authentication required'; end if;
 select jsonb_build_object('coins',p.coins,'categories',(
 select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'price',c.price,
 'owned',c.price=0 or exists(select 1 from public.category_unlocks u where u.user_id=caller and u.category_id=c.id),
 'pictureCount',(select count(distinct regexp_replace(upper(trim(coalesce(q.question->>'a',''))),'[^A-Z0-9]','','g')) from public.category_pictures q where q.category_id=c.id and q.active)) order by c.sort_order)
 from public.categories c where c.id IN ('ANIMALS','FOOD','OBJECTS','TRANSPORT','SPORT','LANDMARKS','TOOLS','NATURE','TECHNOLOGY','FLAGS'))) into result from public.profiles p where p.id=caller;
 return result;
end; $function$
;
CREATE OR REPLACE FUNCTION public.purchase_category(p_category text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare caller uuid:=auth.uid(); balance bigint; cost integer; category text:=upper(p_category);
begin
 if caller is null then raise exception 'Authentication required'; end if;
 select coins into balance from public.profiles where id=caller for update;
 select price into cost from public.categories where id=category;
 if cost is null then raise exception 'Unknown category'; end if;
 if cost=0 or exists(select 1 from public.category_unlocks where user_id=caller and category_id=category) then
   return jsonb_build_object('coins',balance,'alreadyOwned',true);
 end if;
 if (select count(distinct regexp_replace(upper(trim(coalesce(question->>'a',''))),'[^A-Z0-9]','','g')) from public.category_pictures where category_id=category and active)<3 then raise exception 'This category is not ready yet'; end if;
 if balance<cost then raise exception 'Not enough coins'; end if;
 update public.profiles set coins=coins-cost where id=caller;
 insert into public.category_unlocks(user_id,category_id,coins_paid) values(caller,category,cost);
 return jsonb_build_object('coins',balance-cost,'coinsPaid',cost,'alreadyOwned',false);
end; $function$
;


DO $$ BEGIN
 IF (SELECT count(*) FROM public.category_pictures WHERE category_id='TOOLS' AND active) <> 100
 THEN RAISE EXCEPTION 'Tools release must contain exactly 100 active pictures'; END IF;
 IF (SELECT count(DISTINCT question->>'a') FROM public.category_pictures WHERE category_id='TOOLS' AND active) <> 97
 THEN RAISE EXCEPTION 'Tools release must contain exactly 97 distinct answers'; END IF;
 IF EXISTS(SELECT 1 FROM public.category_pictures WHERE category_id='TOOLS' AND active
   AND question->>'image' NOT LIKE 'assets/images/categories/tools/ai-approved/%')
 THEN RAISE EXCEPTION 'Tools contains an unapproved active image'; END IF;
END $$;
COMMIT;
