<script setup lang="ts">
import tippy, {
  type PopperElement,
  type Props,
  roundArrow,
} from "tippy.js";
import { ref, onMounted, inject, watch } from "vue";

export interface TippyProps {
  refKey?: string;
  content?: string;
  as?: string | object;
  options?: Partial<Props>;
  disable?: boolean;
}

export type ProvideTippy = (el: PopperElement) => void;

const props = withDefaults(defineProps<TippyProps>(), {
  as: "span",
});

const tippyRef = ref<PopperElement>();

const init = (el: PopperElement, props: TippyProps) => {
  tippy(el, {
    content: props.content,
    arrow: roundArrow,
    popperOptions: {
      modifiers: [
        {
          name: "preventOverflow",
          options: {
            rootBoundary: "viewport",
          },
        },
      ],
    },
    animation: "shift-away",
    ...props.options,
  });
};

const bindInstance = (el: PopperElement) => {
  if (props.refKey) {
    const bind = inject<ProvideTippy>(`bind[${props.refKey}]`);
    if (bind) {
      bind(el);
    }
  }
};

const vTippy = {
  mounted(el: PopperElement) {
    tippyRef.value = el;
  },
};

watch(
  () => props.disable,
  (disable) => {
    if (tippyRef.value?._tippy) {
      if (disable) {
        tippyRef.value._tippy.disable();
      } else {
        tippyRef.value._tippy.enable();
      }
    }
  }
);

watch(
  () => props.content,
  (content) => {
    if (tippyRef.value?._tippy && content) {
      tippyRef.value._tippy.setContent(content);
    }
  }
);

onMounted(() => {
  if (tippyRef.value) {
    init(tippyRef.value, props);
    bindInstance(tippyRef.value);

    if (props.disable) {
      tippyRef.value._tippy?.disable();
    }
  }
});
</script>

<template>
  <component :is="props.as" v-tippy class="cursor-pointer">
    <slot />
  </component>
</template>
