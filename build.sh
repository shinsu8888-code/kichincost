#!/bin/sh
# assemble single-file app: shell.html + SheetJS + app js bundle
cd "$(dirname "$0")"
{ cat src/shell.html; echo '<script>'; cat src/lib/xlsx.full.min.js; echo; \
  cat src/app1.js src/app2.js src/app3.js src/app4.js src/app5.js; \
  echo '</script></body></html>'; } > www/index.html
