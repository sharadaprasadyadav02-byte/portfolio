export const fallbackContact = {
  mobileNumbers: [{ label: "Mobile", value: "7210205354" }],
  emails: [{ label: "Email", value: "shardakec180@gmail.com" }],
  addresses: [{ label: "Current address", value: "Gurugram, Haryana" }],
  profileLinks: [],
  runningProjectLinks: [],
};

function list(items, fallback) {
  return Array.isArray(items) && items.length > 0 ? items : fallback;
}

export function normalizeContact(contact) {
  const data = contact || {};
  return {
    mobileNumbers: list(data.mobileNumbers, fallbackContact.mobileNumbers),
    emails: list(data.emails, fallbackContact.emails),
    addresses: list(data.addresses, fallbackContact.addresses),
    profileLinks: list(data.profileLinks, []).filter((link) => link.url),
    runningProjectLinks: list(data.runningProjectLinks, []).filter((link) => link.url),
  };
}

function digitsOnly(value = "") {
  return value.replace(/\D/g, "");
}

export function whatsappUrl(mobile) {
  const digits = digitsOnly(mobile);
  if (!digits) return "";
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent("Hi Sharada, I saw your portfolio and would like to talk about a Java backend role.");
  return `https://wa.me/${withCountry}?text=${text}`;
}

export function hireMeMailto(email, name = "") {
  const subject = encodeURIComponent(`Job opportunity for ${name || "you"} - Java Backend Developer`);
  const body = encodeURIComponent(`Hi ${name || ""},\n\nI saw your portfolio and would like to discuss a role with you.\n\nRegards,`);
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

export function findProfileLink(links, keyword) {
  return links.find((link) => link.label?.toLowerCase().includes(keyword) && link.url)?.url || "";
}
