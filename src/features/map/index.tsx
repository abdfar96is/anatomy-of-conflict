// Map feature entry: the canvas map (#map), the lens card (#legend) and the map controls (#mapctl), siblings
// inside #stage as in v2. The engine is imperative; it is created once per mount and destroyed on unmount.

import { useEffect, useMemo, useRef } from 'react';
import { useDb } from '../../app/useT';
import { createMap, type MapApi } from './engine/engine';
import { startSectFrame } from './frame';
import { Legend } from './Legend';
import { MapControls } from './MapControls';
import { startArmsData } from '../arms/useArms';
import { startUcdpData } from '../territory/useUcdp';
import { startMilsitesData } from '../milsites/useMilsites';
import { startPortsData } from '../ports/usePorts';
import { startMembershipsData } from '../blocs/useMemberships';
import { startDisplacementData } from '../displacement/useDisplacement';
import { startViolenceData } from '../violence/useViolence';
import { startMineralsData } from '../minerals/useMinerals';
import { startSanctionsData } from '../sanctions/useSanctions';
import { startFoodData } from '../food/useFood';
import { startAidData } from '../aid/useAid';
import { startPeaceData } from '../peace/usePeace';
import { startDisastersData } from '../disasters/useDisasters';
import { startPetroData } from '../petro/usePetro';
import { startTransitsData } from '../transits/useTransits';
import { startTrafficData } from '../ports/useTraffic';
import { startContainersData } from '../ports/useContainers';
import { startOverlayData } from './overlays';

export function MapStage() {
  // the model itself, not the copy a feature gets when data arrives: the map lives as long as the model does
  const db = useDb().root;
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<MapApi | null>(null);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    // a map that fails to mount must not take the rest of the app down
    try { engine.current = createMap(el, db); } catch (err) { console.error('[atlas] map failed to mount', err); }
    const stopFrame = startSectFrame(db);
    // the lens layers' own files load when a layer is on (from a link too, with the panel closed)
    const stopLayers = startOverlayData();
    // the Defense industries list loads when its lens opens (from a link too)
    const stopArms = startArmsData();
    // the territorial conflicts load when their lens opens or one of them is selected (from a link too)
    const stopUcdp = startUcdpData();
    const stopMilsites = startMilsitesData();
    const stopPorts = startPortsData();
    const stopBlocs = startMembershipsData();
    const stopDisp = startDisplacementData();
    const stopViol = startViolenceData();
    const stopMinerals = startMineralsData();
    const stopSan = startSanctionsData();
    const stopFood = startFoodData();
    const stopAid = startAidData();
    const stopPeace = startPeaceData();
    const stopDisasters = startDisastersData();
    const stopPetro = startPetroData();
    // the chokepoints' ship transits load when their lens opens or a chokepoint is selected
    const stopTransits = startTransitsData();
    const stopTraffic = startTrafficData();
    const stopContainers = startContainersData();
    return () => { stopPetro(); stopDisasters(); stopPeace(); stopAid(); stopFood(); stopViol(); stopSan(); stopMinerals(); stopTransits(); stopDisp(); stopBlocs(); stopContainers(); stopTraffic(); stopPorts(); stopMilsites(); stopUcdp(); stopArms(); stopLayers(); stopFrame(); engine.current?.destroy(); engine.current = null; };
  }, [db]);

  const controls = useMemo(() => ({
    zoom: (f: number) => engine.current?.zoom(f),
    reset: () => engine.current?.reset(),
  }), []);

  return (
    <>
      <div id="map" ref={mount} />
      <Legend />
      <MapControls api={controls} />
    </>
  );
}
