import { Download, ExternalLink, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { RESUME_FILE_NAME, RESUME_URL } from "../hooks/useResume.js";
import { hireMeMailto, whatsappUrl } from "../utils/contactLinks.js";
import ContactForm from "./ContactForm.jsx";

function ContactItem({ icon: Icon, label, value, href }) {
  const content = (
    <>
      <span className="icon-badge small">
        <Icon size={18} />
      </span>
      <span>
        <small>{label}</small>
        <strong>{value}</strong>
      </span>
    </>
  );

  if (href) {
    return (
      <a className="contact-item" href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
        {content}
      </a>
    );
  }

  return <div className="contact-item">{content}</div>;
}

export default function ContactBand({ profile, contact, resumeAvailable }) {
  const primaryEmail = contact.emails[0]?.value;
  const primaryMobile = contact.mobileNumbers[0]?.value;
  // Only the current location is shown publicly. The permanent address stays in the database.
  const currentAddress = contact.addresses.find((address) => address.label?.toLowerCase().includes("current")) || contact.addresses[0];
  const links = [...contact.profileLinks, ...contact.runningProjectLinks];

  return (
    <section className="contact-section" id="contact">
      <div className="contact-cta">
        <p className="eyebrow">Let&apos;s talk</p>
        <h2>Looking for a Java backend developer who delivers?</h2>
        <p>
          I am open to <strong>Java Backend Developer</strong> and <strong>Tech Lead</strong> roles in Spring Boot, microservices and
          automation. Let&apos;s talk about how I can help your team.
        </p>
        <div className="hero-actions">
          {primaryEmail && (
            <a className="button primary" href={hireMeMailto(primaryEmail, profile.name)}>
              <Send size={18} /> Email Me
            </a>
          )}
          {primaryMobile && (
            <a className="button secondary" href={whatsappUrl(primaryMobile)} target="_blank" rel="noreferrer">
              <MessageCircle size={18} /> WhatsApp
            </a>
          )}
          {resumeAvailable && (
            <a className="button ghost" href={RESUME_URL} download={RESUME_FILE_NAME}>
              <Download size={18} /> Resume
            </a>
          )}
        </div>
      </div>

      <div className="contact-grid">
        {contact.emails.map((email) => (
          <ContactItem key={email.value} icon={Mail} label={email.label} value={email.value} href={`mailto:${email.value}`} />
        ))}
        {contact.mobileNumbers.map((mobile) => (
          <ContactItem key={mobile.value} icon={Phone} label={mobile.label} value={mobile.value} href={`tel:${mobile.value}`} />
        ))}
        {currentAddress && <ContactItem icon={MapPin} label="Based in" value={currentAddress.value} />}
      </div>

      <ContactForm />

      {links.length > 0 && (
        <div className="contact-links">
          {links.map((link) => (
            <a className="contact-link" href={link.url} key={link.url} target="_blank" rel="noreferrer">
              {link.label} <ExternalLink size={15} />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
