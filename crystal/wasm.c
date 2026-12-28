/* What the module needs beside Crystal: LLVM's Emscripten exceptions, and the wcwidth of the native binary */
#include <stdint.h>
#include <wchar.h>
#include "widths.h" /* {first, last, width} of every range that is not one column, by script/markdown-wasm */

struct exception { uint32_t class, cleanup; uint64_t one, two; void *object; int32_t type; };

int __THREW__, __threwValue, type;
static struct exception *thrown;

void setThrew(int threw, int value) { if (!__THREW__) { __THREW__ = threw; __threwValue = value; } }
void setTempRet0(int value) { type = value; }
int getTempRet0(void) { return type; }
void tuf_thrown(struct exception *exception) { thrown = exception; }
void *__cxa_find_matching_catch_2(void) { type = thrown->type; return thrown; }

int wcwidth(wchar_t c) {
   int low = 0, high = sizeof widths / sizeof *widths - 1;
   while (low <= high) {
      int middle = (low + high) / 2;
      if (c < widths[middle][0]) high = middle - 1;
      else if (c > widths[middle][1]) low = middle + 1;
      else return widths[middle][2];
   }
   return 1;
}
