// shadcn/ui local components, adapted to the project's dashboard-only SCSS theme.
// Implements the shadcn Card/Input/Button/Separator composition, with Radix Slot,
// Separator and CVA variants, rather than adding a Tailwind global preflight.
import * as React from "react";
import * as SeparatorPrimitive from "@radix-ui/react-separator";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
const buttonVariants=cva("bd-button",{variants:{variant:{default:"",secondary:"bd-secondary"}},defaultVariants:{variant:"default"}});
export const Card=({className,...props}:React.ComponentProps<"div">)=><div data-slot="card" className={clsx("bd-card",className)} {...props}/>;
export const CardHeader=({className,...props}:React.ComponentProps<"div">)=><div data-slot="card-header" className={clsx("bd-card-head",className)} {...props}/>;
export const CardContent=({className,...props}:React.ComponentProps<"div">)=><div data-slot="card-content" className={clsx("bd-card-content",className)} {...props}/>;
export const Input=({className,...props}:React.ComponentProps<"input">)=><input data-slot="input" className={clsx("bd-input",className)} {...props}/>;
export const Button=({className,type="button",variant,asChild=false,...props}:React.ComponentProps<"button">&VariantProps<typeof buttonVariants>&{asChild?:boolean})=>{
 const Comp=asChild?Slot:"button";
 return <Comp data-slot="button" type={type} className={clsx(buttonVariants({variant}),className)} {...props}/>;
};
export const Separator=({className,...props}:React.ComponentProps<typeof SeparatorPrimitive.Root>)=> <SeparatorPrimitive.Root data-slot="separator" className={clsx("bd-separator",className)} {...props}/>;
export const Badge=({children}:React.PropsWithChildren)=><span data-slot="badge" className="bd-badge">{children}</span>;

