import type { InputHTMLAttributes } from "react";

export default interface PasswordInputProps extends Readonly<Omit<InputHTMLAttributes<HTMLInputElement>, "type">> {
    readonly id: string;
}
