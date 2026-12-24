import type { InputHTMLAttributes } from "preact";
import { bem } from "../lib/bem";

import "./Input.css";

// See https://tkdodo.eu/blog/omit-for-discriminated-unions-in-type-script
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

type InputProps = DistributiveOmit<InputHTMLAttributes, "size"> & {
  size?: "lg";
  className?: string;
};

export default function Input({ size, className, ...rest }: InputProps) {
  return (
    <input
      type="text"
      className={`${bem("input", size)} ${className || ""}`}
      {...rest}
    />
  );
}
