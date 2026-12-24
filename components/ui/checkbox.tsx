import { cx } from "./cx";
import { translate } from "./translate";

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Styles the whole line, not just the box. */
  className?: string;
}

/** A tick box with its label: <Checkbox name="active" defaultChecked>Turned on</Checkbox>. */
export function Checkbox({ className, children, ...rest }: CheckboxProps) {
  return (
    <label className={cx("flex cursor-pointer items-center gap-2 text-sm font-medium select-none", className)}>
      <input type="checkbox" className="size-4 accent-brand" {...rest} />
      {translate(children)}
    </label>
  );
}
