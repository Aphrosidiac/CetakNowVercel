<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from "vue";
import { Canvas, PencilBrush, Rect, Circle, Line, IText } from "fabric";
import Lucide from "@/components/Base/Lucide";
import Button from "@/components/Base/Button";

const props = defineProps<{
  modelValue?: string; // JSON string of canvas data
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "save", data: { json: string; thumbnail: string }): void;
  (e: "close"): void;
}>();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const canvasWrapperRef = ref<HTMLDivElement | null>(null);
let fabricCanvas: Canvas | null = null;

const currentTool = ref<"select" | "pen" | "rectangle" | "circle" | "line" | "text" | "eraser" | "fill">("pen");
const currentColor = ref("#000000");
const brushSize = ref(4);
const history = ref<string[]>([]);
const historyIndex = ref(-1);
const isDrawing = ref(false);
const isLoadingHistory = ref(false); // Prevent history save during undo/redo
const canvasWidth = ref(800);
const canvasHeight = ref(500);

// Shape drawing state for click-and-drag
const isDrawingShape = ref(false);
const shapeStartPoint = ref<{ x: number; y: number } | null>(null);
let currentShape: Rect | Circle | Line | IText | null = null;

// Helper to get correct pointer position relative to canvas
const getCanvasPointer = (e: Event): { x: number; y: number } => {
  if (!fabricCanvas) return { x: 0, y: 0 };
  const mouseEvent = e as MouseEvent;
  // Use offsetX/offsetY which are already relative to the target element
  // This works correctly even with CSS transforms on parent elements
  return {
    x: mouseEvent.offsetX,
    y: mouseEvent.offsetY,
  };
};

const colors = [
  "#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff",
  "#ffff00", "#ff00ff", "#00ffff", "#ff8800", "#8800ff",
  "#888888", "#444444"
];

const brushSizes = [
  { value: 2, size: 4 },
  { value: 4, size: 8 },
  { value: 8, size: 12 },
  { value: 12, size: 16 },
  { value: 20, size: 22 },
];

onMounted(async () => {
  await nextTick();
  calculateCanvasSize();
  initCanvas();
  window.addEventListener("resize", handleResize);
});

const calculateCanvasSize = () => {
  if (!canvasWrapperRef.value) return;
  const wrapper = canvasWrapperRef.value;
  // Leave some padding
  canvasWidth.value = wrapper.clientWidth - 40;
  canvasHeight.value = wrapper.clientHeight - 40;
};

const handleResize = () => {
  // Don't resize dynamically to avoid losing work
  // Just calculate on mount
};

onUnmounted(() => {
  if (fabricCanvas) {
    fabricCanvas.dispose();
  }
  window.removeEventListener("resize", handleResize);
});

const initCanvas = () => {
  if (!canvasRef.value) return;

  fabricCanvas = new Canvas(canvasRef.value, {
    width: canvasWidth.value,
    height: canvasHeight.value,
    backgroundColor: "#ffffff",
    isDrawingMode: true,
  });

  // Set up pencil brush
  const pencilBrush = new PencilBrush(fabricCanvas);
  pencilBrush.color = currentColor.value;
  pencilBrush.width = brushSize.value;
  fabricCanvas.freeDrawingBrush = pencilBrush;

  // Load existing data if provided
  if (props.modelValue) {
    try {
      fabricCanvas.loadFromJSON(props.modelValue).then(() => {
        fabricCanvas?.renderAll();
        saveToHistory();
      });
    } catch (e) {
      console.error("Failed to load canvas data:", e);
      saveToHistory();
    }
  } else {
    saveToHistory();
  }

  // Track changes for history
  fabricCanvas.on("object:added", () => {
    if (!isDrawing.value && !isDrawingShape.value && !isLoadingHistory.value) {
      saveToHistory();
    }
  });

  fabricCanvas.on("object:modified", () => {
    if (!isLoadingHistory.value) {
      saveToHistory();
    }
  });

  fabricCanvas.on("path:created", () => {
    if (!isLoadingHistory.value) {
      saveToHistory();
    }
  });

  // Handle fill tool clicks
  fabricCanvas.on("mouse:down", (e) => {
    if (!fabricCanvas) return;
    
    if (currentTool.value === "fill" && e.target) {
      e.target.set("fill", currentColor.value);
      fabricCanvas.renderAll();
      saveToHistory();
      return;
    }
    
    // Handle shape/text drawing - click and drag
    if (["rectangle", "circle", "line", "text"].includes(currentTool.value)) {
      const pointer = getCanvasPointer(e.e);
      shapeStartPoint.value = { x: pointer.x, y: pointer.y };
      isDrawingShape.value = true;
      
      // Create initial shape at mouse position with zero size
      if (currentTool.value === "rectangle") {
        currentShape = new Rect({
          left: pointer.x,
          top: pointer.y,
          width: 1,
          height: 1,
          fill: "transparent",
          stroke: currentColor.value,
          strokeWidth: brushSize.value,
          selectable: false,
          evented: false,
        });
      } else if (currentTool.value === "circle") {
        currentShape = new Circle({
          left: pointer.x,
          top: pointer.y,
          radius: 1,
          fill: "transparent",
          stroke: currentColor.value,
          strokeWidth: brushSize.value,
          selectable: false,
          evented: false,
        });
      } else if (currentTool.value === "line") {
        currentShape = new Line([pointer.x, pointer.y, pointer.x, pointer.y], {
          stroke: currentColor.value,
          strokeWidth: brushSize.value,
          selectable: false,
          evented: false,
        });
      } else if (currentTool.value === "text") {
        currentShape = new IText("Text", {
          left: pointer.x,
          top: pointer.y,
          fontSize: 20 + brushSize.value * 2,
          fill: currentColor.value,
          selectable: false,
          evented: false,
        });
      }
      
      if (currentShape) {
        fabricCanvas.add(currentShape);
        fabricCanvas.renderAll();
      }
    }
  });

  fabricCanvas.on("mouse:move", (e) => {
    if (!fabricCanvas || !isDrawingShape.value || !shapeStartPoint.value || !currentShape) return;
    
    const pointer = getCanvasPointer(e.e);
    const startX = shapeStartPoint.value.x;
    const startY = shapeStartPoint.value.y;
    
    if (currentTool.value === "rectangle") {
      const width = Math.abs(pointer.x - startX);
      const height = Math.abs(pointer.y - startY);
      const left = Math.min(startX, pointer.x);
      const top = Math.min(startY, pointer.y);
      
      (currentShape as Rect).set({
        left,
        top,
        width,
        height,
      });
    } else if (currentTool.value === "circle") {
      const radius = Math.sqrt(
        Math.pow(pointer.x - startX, 2) + Math.pow(pointer.y - startY, 2)
      ) / 2;
      const centerX = (startX + pointer.x) / 2;
      const centerY = (startY + pointer.y) / 2;
      
      (currentShape as Circle).set({
        left: centerX - radius,
        top: centerY - radius,
        radius,
      });
    } else if (currentTool.value === "line") {
      (currentShape as Line).set({
        x2: pointer.x,
        y2: pointer.y,
      });
    }
    // Text doesn't resize during drag
    
    fabricCanvas.renderAll();
  });

  fabricCanvas.on("mouse:up", () => {
    if (!fabricCanvas || !isDrawingShape.value || !currentShape) return;
    
    // Make shape selectable and evented
    currentShape.set({
      selectable: true,
      evented: true,
    });
    
    // For text, enter editing mode
    if (currentTool.value === "text" && currentShape instanceof IText) {
      fabricCanvas.setActiveObject(currentShape);
      currentShape.enterEditing();
      currentShape.selectAll();
    } else {
      fabricCanvas.setActiveObject(currentShape);
    }
    
    fabricCanvas.renderAll();
    saveToHistory();
    
    // Reset state
    isDrawingShape.value = false;
    shapeStartPoint.value = null;
    currentShape = null;
    
    // Switch to select tool after drawing
    setTool("select");
  });
};

const saveToHistory = () => {
  if (!fabricCanvas) return;
  
  // Remove any future history if we're not at the end
  if (historyIndex.value < history.value.length - 1) {
    history.value = history.value.slice(0, historyIndex.value + 1);
  }
  
  const json = JSON.stringify(fabricCanvas.toJSON());
  history.value.push(json);
  historyIndex.value = history.value.length - 1;
  
  // Limit history size
  if (history.value.length > 50) {
    history.value.shift();
    historyIndex.value--;
  }
};

const setTool = (tool: typeof currentTool.value) => {
  currentTool.value = tool;
  if (!fabricCanvas) return;

  if (tool === "pen") {
    fabricCanvas.isDrawingMode = true;
    const brush = new PencilBrush(fabricCanvas);
    brush.color = currentColor.value;
    brush.width = brushSize.value;
    fabricCanvas.freeDrawingBrush = brush;
  } else if (tool === "eraser") {
    fabricCanvas.isDrawingMode = true;
    const brush = new PencilBrush(fabricCanvas);
    brush.color = "#ffffff";
    brush.width = brushSize.value * 3;
    fabricCanvas.freeDrawingBrush = brush;
  } else if (tool === "fill") {
    fabricCanvas.isDrawingMode = false;
    // Fill mode - clicking on objects will fill them
  } else if (tool === "select") {
    fabricCanvas.isDrawingMode = false;
  } else {
    fabricCanvas.isDrawingMode = false;
  }
};

const setColor = (color: string) => {
  currentColor.value = color;
  if (fabricCanvas?.freeDrawingBrush && currentTool.value !== "eraser") {
    fabricCanvas.freeDrawingBrush.color = color;
  }
};

const setBrushSize = (size: number) => {
  brushSize.value = size;
  if (fabricCanvas?.freeDrawingBrush) {
    fabricCanvas.freeDrawingBrush.width = currentTool.value === "eraser" ? size * 3 : size;
  }
};

const addShape = (shape: "rectangle" | "circle" | "line" | "text") => {
  if (!fabricCanvas) return;

  let obj;
  const center = {
    x: canvasWidth.value / 2,
    y: canvasHeight.value / 2,
  };

  switch (shape) {
    case "rectangle":
      obj = new Rect({
        left: center.x - 50,
        top: center.y - 30,
        width: 100,
        height: 60,
        fill: "transparent",
        stroke: currentColor.value,
        strokeWidth: brushSize.value,
      });
      break;
    case "circle":
      obj = new Circle({
        left: center.x - 30,
        top: center.y - 30,
        radius: 30,
        fill: "transparent",
        stroke: currentColor.value,
        strokeWidth: brushSize.value,
      });
      break;
    case "line":
      obj = new Line([center.x - 50, center.y, center.x + 50, center.y], {
        stroke: currentColor.value,
        strokeWidth: brushSize.value,
      });
      break;
    case "text":
      obj = new IText("Text", {
        left: center.x - 20,
        top: center.y - 10,
        fontSize: 20,
        fill: currentColor.value,
      });
      break;
  }

  if (obj) {
    fabricCanvas.add(obj);
    fabricCanvas.setActiveObject(obj);
    fabricCanvas.renderAll();
  }
};

const undo = async () => {
  if (!fabricCanvas || historyIndex.value <= 0) return;
  
  isLoadingHistory.value = true;
  historyIndex.value--;
  const json = history.value[historyIndex.value];
  
  try {
    await fabricCanvas.loadFromJSON(json);
    fabricCanvas.renderAll();
  } catch (e) {
    console.error("Undo failed:", e);
  } finally {
    isLoadingHistory.value = false;
  }
};

const redo = async () => {
  if (!fabricCanvas || historyIndex.value >= history.value.length - 1) return;
  
  isLoadingHistory.value = true;
  historyIndex.value++;
  const json = history.value[historyIndex.value];
  
  try {
    await fabricCanvas.loadFromJSON(json);
    fabricCanvas.renderAll();
  } catch (e) {
    console.error("Redo failed:", e);
  } finally {
    isLoadingHistory.value = false;
  }
};

const clearCanvas = () => {
  if (!fabricCanvas) return;
  fabricCanvas.clear();
  fabricCanvas.backgroundColor = "#ffffff";
  fabricCanvas.renderAll();
  saveToHistory();
};

const deleteSelected = () => {
  if (!fabricCanvas) return;
  const activeObjects = fabricCanvas.getActiveObjects();
  if (activeObjects.length) {
    activeObjects.forEach((obj) => fabricCanvas?.remove(obj));
    fabricCanvas.discardActiveObject();
    fabricCanvas.renderAll();
    saveToHistory();
  }
};

const saveCanvas = () => {
  if (!fabricCanvas) return;

  const json = JSON.stringify(fabricCanvas.toJSON());
  // Full quality image for download/viewing
  const thumbnail = fabricCanvas.toDataURL({
    format: "png",
    quality: 1,
    multiplier: 1,
  });

  emit("update:modelValue", json);
  emit("save", { json, thumbnail });
};

const canUndo = () => historyIndex.value > 0;
const canRedo = () => historyIndex.value < history.value.length - 1;
</script>

<template>
  <div class="drawing-canvas-container">
    <!-- Toolbar -->
    <div class="flex items-center gap-2 p-3 bg-slate-100 border-b border-slate-200 flex-wrap">
      <!-- Tools -->
      <div class="flex items-center gap-1 border-r border-slate-300 pr-3">
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'select' }"
          title="Select"
          @click="setTool('select')"
        >
          <Lucide icon="MousePointer2" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'pen' }"
          title="Pen"
          @click="setTool('pen')"
        >
          <Lucide icon="Pencil" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'eraser' }"
          title="Eraser"
          @click="setTool('eraser')"
        >
          <Lucide icon="Eraser" class="w-5 h-5" />
        </button>
      </div>

      <!-- Shapes -->
      <div class="flex items-center gap-1 border-r border-slate-300 pr-3">
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'rectangle' }"
          title="Rectangle - click and drag on canvas"
          @click="setTool('rectangle')"
        >
          <Lucide icon="Square" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'circle' }"
          title="Circle - click and drag on canvas"
          @click="setTool('circle')"
        >
          <Lucide icon="Circle" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'line' }"
          title="Line - click and drag on canvas"
          @click="setTool('line')"
        >
          <Lucide icon="Minus" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'text' }"
          title="Text - click on canvas to place"
          @click="setTool('text')"
        >
          <Lucide icon="Type" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary text-white hover:bg-primary': currentTool === 'fill' }"
          title="Fill Bucket"
          @click="setTool('fill')"
        >
          <Lucide icon="PaintBucket" class="w-5 h-5" />
        </button>
      </div>

      <!-- Colors -->
      <div class="flex items-center gap-1 border-r border-slate-300 pr-3">
        <div class="flex flex-wrap gap-1 max-w-[150px]">
          <button
            v-for="color in colors"
            :key="color"
            type="button"
            class="w-5 h-5 rounded border-2 transition-transform hover:scale-110"
            :class="currentColor === color ? 'border-primary scale-110' : 'border-slate-300'"
            :style="{ backgroundColor: color }"
            @click="setColor(color)"
          />
        </div>
      </div>

      <!-- Brush Size -->
      <div class="flex items-center gap-1 border-r border-slate-300 pr-3">
        <span class="text-xs text-slate-500 mr-1">Size:</span>
        <button
          v-for="size in brushSizes"
          :key="size.value"
          type="button"
          class="w-7 h-7 rounded flex items-center justify-center hover:bg-slate-200 transition-colors"
          :class="{ 'bg-primary hover:bg-primary': brushSize === size.value }"
          :title="`Brush size ${size.value}px`"
          @click="setBrushSize(size.value)"
        >
          <span 
            class="rounded-full"
            :class="brushSize === size.value ? 'bg-white' : 'bg-slate-700'"
            :style="{ width: size.size + 'px', height: size.size + 'px' }"
          />
        </button>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-1 border-r border-slate-300 pr-3">
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors disabled:opacity-50"
          title="Undo"
          :disabled="!canUndo()"
          @click="undo"
        >
          <Lucide icon="Undo2" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors disabled:opacity-50"
          title="Redo"
          :disabled="!canRedo()"
          @click="redo"
        >
          <Lucide icon="Redo2" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors text-danger"
          title="Delete Selected"
          @click="deleteSelected"
        >
          <Lucide icon="Trash2" class="w-5 h-5" />
        </button>
        <button
          type="button"
          class="p-2 rounded hover:bg-slate-200 transition-colors text-danger"
          title="Clear All"
          @click="clearCanvas"
        >
          <Lucide icon="XCircle" class="w-5 h-5" />
        </button>
      </div>

      <!-- Save/Close -->
      <div class="flex items-center gap-2 ml-auto">
        <Button variant="outline-secondary" size="sm" @click="$emit('close')">
          Cancel
        </Button>
        <Button variant="primary" size="sm" @click="saveCanvas">
          <Lucide icon="Save" class="w-4 h-4 mr-1" />
          Save Design
        </Button>
      </div>
    </div>

    <!-- Canvas -->
    <div ref="canvasWrapperRef" class="canvas-wrapper bg-slate-200 p-4 flex items-center justify-center overflow-auto">
      <div class="bg-white shadow-lg">
        <canvas ref="canvasRef" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.drawing-canvas-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
}

.canvas-wrapper {
  flex: 1;
  min-height: 0;
}
</style>
