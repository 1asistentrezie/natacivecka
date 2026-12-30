// Natáčecí den – připojení k Supabase (Project URL a anon public klíč)
window.ND_CONFIG = {
  // složky obrazů převedené z PDF „Marika – složky pro aplikaci“ (02/11/2026)
  slozkyData: "../slozky-marika.json",
  // samostatná data storyboardové kopie; plán se bere z řádku Mariky
  project: "marikasb",
  // upozornění sdílí se skupinou Mariky (stejní lidé)
  pushGroup: "marika",
  sourceMain: "main",
  url: "https://ykjmtuazrfbgsvxzwykh.supabase.co",
  anonKey: "sb_publishable_VwUxE-EIwIorscAG3NSpfg_OCufq1DQ",
  // veřejný klíč pro upozornění (Web Push); soukromý klíč je jen v Supabase Secrets
  vapidPublic: "BJTYwdfcL3GYFHmPFsuQmu0y41_kV20Xm6rwKHkAofSyaMPMqHaZCdwskFBnACoc6GPFuAjQ1fBM2aQGKkVI5lE"
};
