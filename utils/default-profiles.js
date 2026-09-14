/**
 * Perfiles de encabezados por defecto requeridos para Staging SVN.
 */
export const DEFAULT_PROFILES = [
  {
    id: "default-svn-qa",
    name: "svn Staging QA",
    badge: "QA",
    color: "#0284c7", // Sky blue
    isDefault: true,
    urlFilter: "*",
    domains: ["canalnegocios-qa.apps.ambientesbc.com"],
    targetUrl: "https://canalnegocios-qa.apps.ambientesbc.com/",
    headers: [
      {
        id: "header-qa-1",
        name: "aws-cf-cd-svn-qa-ef51z7d4",
        value: "ACA8CD38-84A3-4093-B85F-BD5383629989",
        operation: "set",
        enabled: true
      }
    ]
  },
  {
    id: "default-svn-pdn",
    name: "svn Staging PDN",
    badge: "PDN",
    color: "#16a34a", // Emerald green
    isDefault: true,
    urlFilter: "*",
    domains: ["svnegocios.apps.bancolombia.com"],
    targetUrl: "https://svnegocios.apps.bancolombia.com/",
    headers: [
      {
        id: "header-pdn-1",
        name: "aws-cf-cd-svn-pdn-nxa68kau",
        value: "BU3GGKTK-1X9U-M4ZW-MMXZ-QC81CZ8QH97P",
        operation: "set",
        enabled: true
      }
    ]
  }
];

export const DEFAULT_SETTINGS = {
  enabled: true,
  activeProfileId: "default-svn-qa",
  profiles: DEFAULT_PROFILES
};
