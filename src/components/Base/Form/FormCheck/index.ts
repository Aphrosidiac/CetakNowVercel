import FormCheck from "./FormCheck.vue";
import Input, { type InputProps } from "./Input.vue";

export type { InputProps };

const FormCheckComponent = Object.assign(FormCheck, {
  Input,
});

export default FormCheckComponent;
