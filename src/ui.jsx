import React from "react";
import { ArrowRight } from "lucide-react";
export function Field({
  name,
  label = name,
  value = "",
  current,
  items,
  type = "text",
  optional = false,
  ...props
}) {
  return (
    <label>
      {label}
      {items ? (
        <select
          name={name}
          {...(current === undefined
            ? { defaultValue: value }
            : { value: current })}
          required={!optional}
          {...props}
        >
          {items.map((i) => {
            const [k, v] = Array.isArray(i) ? i : [i, i];
            return (
              <option key={k} value={k}>
                {v}
              </option>
            );
          })}
        </select>
      ) : (
        <input
          name={name}
          {...(current === undefined
            ? { defaultValue: value }
            : { value: current })}
          type={type}
          required={!optional}
          {...props}
        />
      )}
    </label>
  );
}
export function Toggle({ name, label, value = true }) {
  return (
    <label className="toggle">
      <input type="checkbox" name={name} defaultChecked={value} />
      {label}
    </label>
  );
}
export function Form({ children, on, label = "Save changes" }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        on(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      {children}
      <button className="primary">
        {label} <ArrowRight />
      </button>
    </form>
  );
}
export function Empty({ children = "Nothing here yet" }) {
  return <div className="empty">{children}</div>;
}
export function Metrics({ values }) {
  return (
    <div className="metrics">
      {Object.entries(values).map(([label, value]) => (
        <section key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </section>
      ))}
    </div>
  );
}
export function Logo({ brand }) {
  return (
    <b className="logo">
      <i /> {brand}
    </b>
  );
}
