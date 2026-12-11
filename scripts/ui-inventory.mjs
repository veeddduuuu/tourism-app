import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const frontend = fileURLToPath(new URL("../apps/frontend/", import.meta.url));
const directories = ["app", "components", "providers", "hooks", "lib", "constants", "stores", "services"];
const files = directories.flatMap((directory) => readdirSync(join(frontend, directory), { recursive: true })
  .filter((name) => /\.tsx?$/.test(name))
  .map((name) => normalize(join(frontend, directory, name))));
const known = new Set(files);
const routes = files.filter((name) => name.startsWith(join(frontend, "app") + sep));
const components = files.filter((name) => name.startsWith(join(frontend, "components") + sep) && name.endsWith(".tsx"));
const interactions = [];
const bypasses = [];
const graph = new Map();
const short = (file) => relative(frontend, file).split(sep).join("/");
const uiProp = /^(on[A-Z]|accessibility|aria-|placeholder$|label$|title$|disabled$)/;

for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const dependencies = new Set();
  const unstyled = new Set();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || statement.moduleSpecifier.text !== "react-native") continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const item of bindings.elements) {
      const original = item.propertyName?.text ?? item.name.text;
      if (/^(Pressable|TextInput|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback)$/.test(original)) {
        unstyled.add(item.name.text);
      }
    }
  }
  function addDependency(specifier) {
    if (!specifier.startsWith(".")) return;
    const stem = resolve(dirname(file), specifier);
    for (const suffix of ["", ".ts", ".tsx", ".web.ts", ".web.tsx", ".ios.ts", ".ios.tsx",
      ".android.ts", ".android.tsx", ".native.ts", ".native.tsx", "/index.ts", "/index.tsx"]) {
      const candidate = normalize(stem + suffix);
      if (known.has(candidate)) dependencies.add(candidate);
    }
  }
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
      && !node.importClause?.isTypeOnly && !node.isTypeOnly && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) {
      addDependency(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node) && node.arguments.length === 1
      && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === "require")
      && ts.isStringLiteralLike(node.arguments[0])) {
      addDependency(node.arguments[0].text);
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source);
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      const wrapper = short(file) === "components/common/EditorialControls.tsx";
      const hiddenFileInput = tag === "input" && node.attributes.properties.some((prop) => ts.isJsxAttribute(prop) && prop.name.getText(source) === "hidden");
      if (!wrapper && (unstyled.has(tag) || (/^(button|input|select|textarea)$/.test(tag) && !hiddenFileInput))) {
        bypasses.push({ file: short(file), line: line + 1, element: tag });
      }
      const props = node.attributes.properties.filter((prop) => ts.isJsxAttribute(prop) && uiProp.test(prop.name.getText(source)));
      if (props.length) {
        interactions.push({
          file: short(file), line: line + 1, element: tag,
          props: props.map((prop) => prop.getText(source).replace(/\s+/g, " ")),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  graph.set(file, dependencies);
}

const reachable = new Set();
function walk(file) {
  if (reachable.has(file)) return;
  reachable.add(file);
  for (const dependency of graph.get(file) ?? []) walk(dependency);
}
routes.forEach(walk);

const inventory = {
  routes: routes.map(short).sort(),
  components: components.map((file) => ({ file: short(file), reachable: reachable.has(file) })),
  controls: interactions.filter((record) => reachable.has(join(frontend, record.file))),
  unstyledControls: bypasses,
};
console.log(JSON.stringify(inventory, null, 2));
if (process.argv.includes("--check") && bypasses.length) process.exitCode = 1;
