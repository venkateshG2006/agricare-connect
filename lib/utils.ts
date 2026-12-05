import clsx, { type ClassValue } from "clsx";
export const cn = (...i: ClassValue[]) => clsx(i);
export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
export const uid = () => Math.random().toString(36).slice(2, 10);
