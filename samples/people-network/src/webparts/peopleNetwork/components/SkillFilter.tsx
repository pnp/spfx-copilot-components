import * as React from "react";
import { normalizeSkillQuery } from "../logic/skills";

export interface ISkillFilterProps {
  value: string;
  onChange: (value: string) => void;
}

export function SkillFilter(props: ISkillFilterProps): React.ReactElement {
  const active = normalizeSkillQuery(props.value).length > 0;
  return (
    <div className="skill-filter">
      <label htmlFor="pn-skill-filter">Filter by skill</label>
      <div className="skill-filter-field">
        <input
          id="pn-skill-filter"
          type="search"
          value={props.value}
          placeholder="Search skills"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={80}
          onChange={(event) => props.onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
            }
          }}
        />
        {active
          ? (
            <button
              type="button"
              className="skill-filter-clear"
              aria-label="Clear skill filter"
              onClick={() => props.onChange("")}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )
          : null}
      </div>
    </div>
  );
}
