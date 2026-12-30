import React from "react";
import { ChevronDown, ArrowRight } from "lucide-react";
import { SportIcon } from "./Hub";
import { Form, Field } from "./ui";

export function SportSwitcher({ db, run }) {
  const { identity, identities } = db.me;
  const available = db.sports.filter(
    (s) => !identities.some((i) => i.sport === s.id),
  );
  return (
    <details className="sportSwitcher">
      <summary>
        <SportIcon name={identity.name} />
        <strong>{identity.name}</strong>
        <span>Switch sport</span>
        <ChevronDown />
      </summary>
      <p>
        Each sport has its own record, teams, position and photo. Your primary
        sport opens on sign-in.
      </p>
      {identities.map((i) => (
        <button
          type="button"
          key={i.id}
          disabled={i.id === identity.id}
          onClick={() =>
            run("identity.switch", { identity: i.id }, null, i.name + " active")
          }
        >
          <SportIcon name={i.name} />
          {i.name}
          {i.is_primary && <small>Primary</small>}
          {i.id === identity.id ? <span>Active</span> : <ArrowRight />}
        </button>
      ))}
      {available.length > 0 && (
        <Form
          label="Add & switch"
          on={(d) => run("identity.add", d, null, "Sport added · Beginner")}
        >
          <Field
            label="Add a sport identity"
            name="sport"
            items={[
              ["", "Choose a sport"],
              ...available.map((s) => [s.id, s.name]),
            ]}
          />
          <p>Start at Beginner with 0 XP. Previous casual games stay casual.</p>
        </Form>
      )}
    </details>
  );
}
