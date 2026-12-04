// Généré par packages/generator/src/examples.ts : ne pas modifier à la main.
import type { StepTrace, Technique } from "@tectonik/shared";

export interface TechniqueExample {
  technique: Technique;
  width: number;
  height: number;
  regions: string;
  /** chiffres posés au moment de l'étape, « 0 » pour une case vide */
  values: string;
  /** candidats de chaque case à ce moment (masques, éliminations précédentes comprises) */
  candidates: number[];
  solution: string;
  /** l'étape illustrée */
  step: StepTrace;
}

export const TECHNIQUE_EXAMPLES: TechniqueExample[] = [{"technique":"hiddenSingle","width":5,"height":5,"regions":"0001100211222134423344433","values":"0000110520040001000502000","candidates":[60,28,24,24,0,0,12,0,0,56,12,0,10,24,26,0,40,10,30,0,56,0,56,30,30],"solution":"5243113525241431532532414","step":{"technique":"hiddenSingle","cells":[0,1,2,5,6],"targets":[0],"digits":[5]}},{"technique":"nakedSingle","width":5,"height":5,"regions":"0111100012034223344233442","values":"0435130123400545000100002","candidates":[36,0,0,0,0,0,36,0,0,0,0,4,24,0,0,0,14,30,8,0,30,30,62,56,0],"solution":"2435135123424545313114252","step":{"technique":"nakedSingle","cells":[5,7,10,15],"targets":[11],"digits":[2]}},{"technique":"pointing","width":5,"height":5,"regions":"0000011222113224135544555","values":"5020000050252301414032530","candidates":[0,26,0,26,26,10,10,18,0,22,0,0,0,0,6,0,0,0,0,6,0,0,0,0,6],"solution":"5423113154252321414132532","step":{"technique":"pointing","cells":[5,6],"targets":[1],"digits":[1]}},{"technique":"nakedPair","width":5,"height":5,"regions":"0001120111203342233325555","values":"1000000145002312015400001","candidates":[0,60,44,12,12,40,56,0,0,0,58,56,0,0,0,0,40,0,0,0,58,24,28,12,0],"solution":"1232335145142312515443421","step":{"technique":"nakedPair","cells":[5,16],"targets":[10,11,20],"digits":[3,5]}},{"technique":"hiddenPair","width":7,"height":6,"regions":"012233301122330144255064788566477856647785","values":"040050002000404000000200041000005342004121","candidates":[10,0,42,30,0,14,14,10,0,10,30,14,0,6,0,10,48,46,44,44,44,0,42,50,12,0,0,36,58,58,34,12,0,0,0,0,58,46,0,0,0,0],"solution":"141252332343414152523234341515125342434121","step":{"technique":"hiddenPair","cells":[17,37],"targets":[17,37],"digits":[2,3]}},{"technique":"nakedTriple","width":6,"height":5,"regions":"011112003122043322444335645555","values":"000002400405000004340402120004","candidates":[14,38,46,36,10,0,0,14,10,0,10,0,6,34,12,36,10,0,0,0,34,0,42,0,0,0,42,42,42,0],"solution":"353212421435153214341452125314","step":{"technique":"nakedTriple","cells":[7,8,14],"targets":[13],"digits":[1,2,3]}},{"technique":"contradiction","width":5,"height":5,"regions":"0111102213002430544355544","values":"0000030000000410005000000","candidates":[54,54,62,62,62,0,6,14,36,12,54,48,14,0,0,54,30,14,0,12,30,30,30,14,14],"solution":"4241331352252411435332121","step":{"technique":"contradiction","cells":[6],"targets":[6],"digits":[2]}}];

/** Grille du tutoriel : facile, première déduction par la règle des zones, deuxième par une voisine. */
export const TUTORIAL = {
  "width": 5,
  "height": 5,
  "regions": "0111200022033423334455544",
  "grid": "0000340001000000050010200",
  "solution": "3132342541131322454513212"
};
