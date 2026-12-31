import { useState } from "react";
import type PasswordInputProps from "../types/input/password-input";
import "../styles/components/password-input.css";

export default function PasswordInput(props: PasswordInputProps) {
    const { id, disabled, className, ...inputProps } = props;
    const [visible, setVisible] = useState<boolean>(false);
    const action = visible ? "Ocultar contraseña" : "Mostrar contraseña";

    return (
        <div className="password-input">
            <input
                {...inputProps}
                id={id}
                className={`password-input-field${className ? ` ${className}` : ""}`}
                type={visible ? "text" : "password"}
                disabled={disabled}
            />
            <button
                className="password-visibility-toggle"
                type="button"
                aria-label={action}
                aria-controls={id}
                aria-pressed={visible}
                title={action}
                disabled={disabled}
                onClick={() => setVisible((current) => !current)}
            >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    {visible && <path d="m3 3 18 18" />}
                </svg>
            </button>
        </div>
    );
}
