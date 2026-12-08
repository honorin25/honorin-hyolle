// Taux par défaut 2026 (18,6% PS suite hausse CSG, PFU 31,4% = 12,8% IR + 18,6% PS).
// Volontairement modifiables : passés en paramètres, jamais figés ailleurs dans ce fichier.
const TAUX_PS_DEFAUT = 0.186;
const TAUX_IR_PFU_DEFAUT = 0.128;

function calculerImpotPEA({ montantInvesti, valeurFinale, dureeDetentionAns, tauxPS = TAUX_PS_DEFAUT, tauxIrAvant5Ans = TAUX_IR_PFU_DEFAUT }) {
  const gain = Math.max(0, valeurFinale - montantInvesti);
  const tauxApplique = dureeDetentionAns >= 5 ? tauxPS : (tauxPS + tauxIrAvant5Ans);
  const impot = gain * tauxApplique;
  return { gain, impot, tauxApplique, valeurNette: valeurFinale - impot };
}

function calculerAbattementDureeDetention(dureeDetentionAns, regime) {
  if (regime === "renforce") {
    if (dureeDetentionAns >= 8) return 0.85;
    if (dureeDetentionAns >= 4) return 0.65;
    if (dureeDetentionAns >= 1) return 0.50;
    return 0;
  }
  if (regime === "droit_commun") {
    if (dureeDetentionAns >= 8) return 0.65;
    if (dureeDetentionAns >= 2) return 0.50;
    return 0;
  }
  return 0;
}

function calculerImpotCTO({
  montantInvesti, valeurFinale, mode, tauxPS = TAUX_PS_DEFAUT, tauxIrPFU = TAUX_IR_PFU_DEFAUT,
  tauxMarginalIR = null, dureeDetentionAns = 0, acquisAvant2018 = false, regimeAbattement = "aucun",
}) {
  const gain = Math.max(0, valeurFinale - montantInvesti);

  if (mode === "pfu") {
    const impot = gain * (tauxIrPFU + tauxPS);
    return { gain, impot, valeurNette: valeurFinale - impot, abattementApplique: 0 };
  }

  if (tauxMarginalIR === null) throw new Error("tauxMarginalIR requis en mode barème");
  const abattement = (acquisAvant2018 && regimeAbattement !== "aucun")
    ? calculerAbattementDureeDetention(dureeDetentionAns, regimeAbattement)
    : 0;

  const gainImposableIR = gain * (1 - abattement);
  const impotIR = gainImposableIR * tauxMarginalIR;
  const impotPS = gain * tauxPS; // l'abattement ne joue jamais sur les prélèvements sociaux
  const impot = impotIR + impotPS;

  return { gain, impot, valeurNette: valeurFinale - impot, abattementApplique: abattement };
}

const TABLE_RVTO = [
  { ageMax: 49, fraction: 0.70 },
  { ageMax: 59, fraction: 0.50 },
  { ageMax: 69, fraction: 0.40 },
  { ageMax: Infinity, fraction: 0.30 },
];

function fractionImposableRVTO(agePremierVersement) {
  return TABLE_RVTO.find(tranche => agePremierVersement <= tranche.ageMax).fraction;
}

function calculerImpotPERCapital({
  totalVerse, valeurFinale, versementsDeduits, tauxMarginalIR, tauxPS = TAUX_PS_DEFAUT, tauxIrPFU = TAUX_IR_PFU_DEFAUT,
}) {
  const gain = Math.max(0, valeurFinale - totalVerse);

  if (versementsDeduits) {
    const impotVersements = totalVerse * tauxMarginalIR;
    const impotGain = gain * (tauxIrPFU + tauxPS);
    const impot = impotVersements + impotGain;
    return { gain, impot, valeurNette: valeurFinale - impot, detail: { impotVersements, impotGain } };
  }

  const impotGain = gain * tauxPS; // versements non déduits : capital exonéré, seuls les gains supportent les PS
  return { gain, impot: impotGain, valeurNette: valeurFinale - impotGain, detail: { impotVersements: 0, impotGain } };
}

function calculerImpotPERRenteAnnuelle({
  renteAnnuelleBrute, versementsDeduits, tauxMarginalIR, agePremierVersement = null,
  tauxPS = TAUX_PS_DEFAUT, tauxPSRevenusRemplacement = 0.091, abattementPension = 0.10,
}) {
  if (versementsDeduits) {
    const renteImposableIR = renteAnnuelleBrute * (1 - abattementPension);
    const impotIR = renteImposableIR * tauxMarginalIR;
    const impotPS = renteAnnuelleBrute * tauxPSRevenusRemplacement;
    const impot = impotIR + impotPS;
    return { impot, renteNetteAnnuelle: renteAnnuelleBrute - impot, regime: "pension_de_retraite", fractionImposable: 1 - abattementPension };
  }

  if (agePremierVersement === null) throw new Error("agePremierVersement requis pour une rente à titre onéreux");
  const fraction = fractionImposableRVTO(agePremierVersement);
  const renteImposable = renteAnnuelleBrute * fraction;
  const impotIR = renteImposable * tauxMarginalIR;
  const impotPS = renteImposable * tauxPS;
  const impot = impotIR + impotPS;
  return { impot, renteNetteAnnuelle: renteAnnuelleBrute - impot, regime: "rente_viagere_titre_onereux", fractionImposable: fraction };
}

if (typeof module !== "undefined") {
  module.exports = {
    calculerImpotPEA, calculerImpotCTO, calculerAbattementDureeDetention,
    calculerImpotPERCapital, calculerImpotPERRenteAnnuelle, fractionImposableRVTO,
  };
}
