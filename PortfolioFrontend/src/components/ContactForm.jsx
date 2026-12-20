import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { sendContactMessage } from "../api/portfolioApi.js";

const EMPTY = { name: "", email: "", company: "", message: "", website: "" };

function validate(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = "Please enter your name";
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) errors.email = "Please enter a valid email";
  if (values.message.trim().length < 10) errors.message = "Please write at least 10 characters";
  return errors;
}

export default function ContactForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [serverMessage, setServerMessage] = useState("");

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setState("sending");
    try {
      const result = await sendContactMessage(values);
      if (result.ok) {
        setState("sent");
        setValues(EMPTY);
        return;
      }
      setErrors(result.fieldErrors);
      setServerMessage(result.status === 429 ? "You have sent a few messages already. Please try again in a while." : result.message);
      setState("error");
    } catch {
      setServerMessage("Could not reach the server. Please email me directly instead.");
      setState("error");
    }
  };

  if (state === "sent") {
    return (
      <div className="contact-form contact-form-done" role="status">
        <CheckCircle2 size={28} />
        <div>
          <strong>Thank you! Your message has been sent.</strong>
          <p>I usually reply within a day.</p>
        </div>
        <button type="button" className="button ghost small" onClick={() => setState("idle")}>
          Send another
        </button>
      </div>
    );
  }

  const field = (name, label, props = {}) => (
    <label className={`form-field ${errors[name] ? "has-error" : ""}`}>
      <span>{label}</span>
      {props.multiline ? (
        <textarea
          name={name}
          rows={5}
          value={values[name]}
          onChange={update(name)}
          aria-invalid={Boolean(errors[name])}
          maxLength={2000}
          placeholder={props.placeholder}
        />
      ) : (
        <input
          name={name}
          type={props.type || "text"}
          value={values[name]}
          onChange={update(name)}
          aria-invalid={Boolean(errors[name])}
          autoComplete={props.autoComplete}
          maxLength={props.maxLength || 120}
          placeholder={props.placeholder}
        />
      )}
      {errors[name] && <small className="form-error">{errors[name]}</small>}
    </label>
  );

  return (
    <form className="contact-form" onSubmit={submit} noValidate>
      <div className="contact-form-head">
        <h3>Send me a message</h3>
        <p>Tell me about the role or project. I read every message.</p>
      </div>
      <div className="form-row">
        {field("name", "Your name", { autoComplete: "name", maxLength: 80, placeholder: "Your full name" })}
        {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "you@company.com" })}
      </div>
      {field("company", "Company (optional)", { autoComplete: "organization", placeholder: "Company name" })}
      {field("message", "Message", { multiline: true, placeholder: "Hi Sharada, we have a Java backend role…" })}

      {/* Honeypot: hidden from people, filled by simple bots. */}
      <label className="form-honeypot" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={update("website")} />
      </label>

      {state === "error" && serverMessage && (
        <p className="form-server-error" role="alert">
          {serverMessage}
        </p>
      )}

      <button className="button primary" type="submit" disabled={state === "sending"}>
        {state === "sending" ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
        {state === "sending" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
