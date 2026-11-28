// Icons from game-icons.net by Lorc, Delapouite and contributors, CC BY 3.0.
import type { IconType } from "react-icons";
import {
  GiAllSeeingEye, GiAnvilImpact, GiAssassinPocket, GiBarbedSun, GiBlackHoleBolas, GiBloodySword, GiBookAura, GiCrownedSkull,
  GiCyclops, GiEvilHand, GiEvilMoon, GiFloatingTentacles, GiGalaxy, GiHourglass, GiKey, GiKrakenTentacle, GiLampreyMouth, GiPlanetCore, GiPointing,
  GiRingingBell, GiSaltShaker, GiSharpLips, GiThornyVine, GiTwinShell,
} from "react-icons/gi";
import type { GodId } from "@/game/gods";
import type { SigilId } from "@/game/sleeper";

export const SIGIL_ICON: Record<SigilId, IconType> = {
  eye: GiAllSeeingEye, blade: GiBloodySword, key: GiKey, salt: GiSaltShaker, mouth: GiSharpLips, bell: GiRingingBell, hand: GiEvilHand, thorn: GiThornyVine,
};

export const GOD_ICON: Record<GodId, IconType> = {
  furnace: GiBarbedSun, oth: GiPlanetCore, nyl: GiEvilMoon, sathroch: GiBlackHoleBolas, unborn: GiGalaxy, gharn: GiAnvilImpact,
  ilun: GiBookAura, hush: GiLampreyMouth, vey: GiHourglass, kharvessa: GiKrakenTentacle, finger: GiPointing, asheth: GiCyclops,
  qor: GiAssassinPocket, twins: GiTwinShell, crown: GiCrownedSkull, azhum: GiFloatingTentacles,
};

export const ICON_CREDIT = "Icons by Lorc, Delapouite and contributors at game-icons.net (CC BY 3.0)";
