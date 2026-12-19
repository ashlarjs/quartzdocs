import { dynamic, type JSX } from "@solidjs/web";
import { Show, createContext, createMemo, createSignal, createUniqueId, omit, onSettled, useContext, type ValidComponent } from "solid-js";
import { ControlSizeContext, useControlSize, type ControlSize } from "../core/control-size";
import { cn } from "../lib/utils";
import { useLabels } from "./locale-provider";

/*
 * A form field: label, control, help text and error, wired together by ids.
 * The label targets the control, the description and error are linked with aria-describedby,
 * and `invalid` sets aria-invalid on the control.
 *
 *   <Field invalid={!!errors.email}>
 *     <FieldLabel>Email</FieldLabel>
 *     <Input type="email" />                 ← Input reads the field
 *     <FieldDescription>We never share it.</FieldDescription>
 *     <FieldError>{errors.email}</FieldError>
 *   </Field>
 *
 * `size` on Field sizes the label and the controls inside; a control's own `size` still wins.
 */

type FieldContextValue = {
  controlId: string;
  labelId: string;
  descriptionId: string;
  errorId: string;
  invalid: () => boolean;
  disabled: () => boolean;
  required: () => boolean;
  hasDescription: () => boolean;
  setHasDescription: (v: boolean) => void;
};

const FieldContext = createContext<FieldContextValue | null>(null);

export function useField() {
  return useContext(FieldContext);
}

/**
 * The attributes a control spreads to join the nearest Field: id, aria-describedby, aria-invalid,
 * disabled and required. Outside a Field every value is undefined, so the control's own props win.
 */
export function useFieldControl() {
  const field = useField();
  return {
    get id() {
      return field?.controlId;
    },
    get "aria-describedby"() {
      if (!field) return undefined;
      const ids = [field.hasDescription() && field.descriptionId, field.invalid() && field.errorId].filter(Boolean);
      return ids.length ? ids.join(" ") : undefined;
    },
    get "aria-invalid"() {
      return field?.invalid() ? ("true" as const) : undefined;
    },
    get disabled() {
      return field?.disabled() || undefined;
    },
    get required() {
      return field?.required() || undefined;
    },
  };
}

const fieldGap: Record<ControlSize, string> = { xs: "gap-1", sm: "gap-1.5", default: "gap-1.5", lg: "gap-2" };
const labelText: Record<ControlSize, string> = { xs: "text-ui-sm", sm: "text-ui", default: "text-ui", lg: "text-ui-lg" };

export type FieldProps = JSX.HTMLAttributes<HTMLDivElement> & {
  size?: ControlSize;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** The control's id. Generated when omitted. */
  controlId?: string;
};

export function Field(props: FieldProps) {
  const id = createUniqueId();
  const [hasDescription, setHasDescription] = createSignal(false);
  const size = useControlSize(() => props.size);
  const outer = useContext(ControlSizeContext);
  const ctx: FieldContextValue = {
    get controlId() {
      return props.controlId ?? `field-${id}`;
    },
    labelId: `field-${id}-label`,
    descriptionId: `field-${id}-description`,
    errorId: `field-${id}-error`,
    invalid: () => !!props.invalid,
    disabled: () => !!props.disabled,
    required: () => !!props.required,
    hasDescription,
    setHasDescription,
  };
  const rest = omit(props, "class", "size", "invalid", "disabled", "required", "controlId");
  return (
    <FieldContext value={ctx}>
      <ControlSizeContext value={props.size ?? outer}>
        <div
          data-slot="field"
          data-size={size()}
          data-invalid={props.invalid ? "" : undefined}
          data-disabled={props.disabled ? "" : undefined}
          class={cn("group/field flex min-w-0 flex-col", fieldGap[size()], props.class)}
          {...rest}
        />
      </ControlSizeContext>
    </FieldContext>
  );
}

export type FieldLabelProps = JSX.LabelHTMLAttributes<HTMLLabelElement> & {
  /** Shows a quiet "Optional" after the text. A required field shows an asterisk on its own. */
  optional?: boolean;
};

export function FieldLabel(props: FieldLabelProps) {
  const labels = useLabels("field");
  const field = useField();
  const size = useControlSize<ControlSize>(() => undefined);
  const rest = omit(props, "class", "children", "optional");
  return (
    <label
      data-slot="field-label"
      id={field?.labelId}
      for={field?.controlId}
      class={cn(
        labelText[size()],
        // After the size: a font-size class drops an earlier leading-* when classes merge.
        "flex items-center gap-2 leading-none font-medium select-none group-data-disabled/field:opacity-64",
        props.class,
      )}
      {...rest}
    >
      {props.children}
      <Show when={field?.required()}>
        <span aria-hidden="true" class="-ms-1.5 text-destructive-text">
          *
        </span>
      </Show>
      <Show when={props.optional}>
        <span class="font-normal text-muted-foreground">{labels().optional}</span>
      </Show>
    </label>
  );
}

/** Label row with something at the end, e.g. a "Forgot password?" link. */
export function FieldLabelRow(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="field-label-row" class={cn("flex items-center justify-between gap-3", props.class)} {...rest} />;
}

export type FieldControlProps = Record<string, unknown> & { as: ValidComponent };

/**
 * Wires any other control into the field (id, aria-describedby, aria-invalid):
 * `<FieldControl as={Textarea} />`. Input, Textarea, PasswordInput and the Select trigger already are.
 */
export function FieldControl(props: FieldControlProps) {
  const attrs = useFieldControl();
  const rest = omit(props, "as");
  const Tag = dynamic(() => props.as);
  return <Tag data-slot="field-control" {...attrs} {...rest} />;
}

export function FieldDescription(props: JSX.HTMLAttributes<HTMLParagraphElement>) {
  const field = useField();
  onSettled(() => {
    field?.setHasDescription(true);
    return () => field?.setHasDescription(false);
  });
  const rest = omit(props, "class");
  return (
    <p data-slot="field-description" id={field?.descriptionId} class={cn("text-ui-sm text-pretty text-muted-foreground", props.class)} {...rest} />
  );
}

export type FieldErrorProps = Omit<JSX.HTMLAttributes<HTMLParagraphElement>, "children"> & {
  /** The message. Nothing renders while it is empty. */
  children?: JSX.Element;
};

/** Rises in while the field is `invalid` and it has a message; the field links it to the control then. */
export function FieldError(props: FieldErrorProps) {
  const field = useField();
  const message = createMemo(() => props.children);
  // Inside a Field it shows only while the field is invalid, the same state that points the
  // control's aria-describedby at it. On its own it shows whenever it has a message.
  const shown = () => (field ? field.invalid() : true) && message();
  const rest = omit(props, "class", "children");
  return (
    <Show when={shown()}>
      <p
        data-slot="field-error"
        id={field?.errorId}
        role="alert"
        class={cn("animate-rise text-ui-sm text-destructive-text", props.class)}
        {...rest}
      >
        {message()}
      </p>
    </Show>
  );
}

/** Stacks fields with the house rhythm (16px). */
export function FieldGroup(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="field-group" class={cn("flex flex-col gap-4", props.class)} {...rest} />;
}
