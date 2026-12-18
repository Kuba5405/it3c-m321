#!/usr/bin/env bash
#
# Prüft Szenario S8: hält der Quelltext die Regeln aus CLAUDE.md?
#
#   1. Keine Streams. Im batch-writer zusätzlich keine Lambdas und kein Wort "stream";
#      im chat-service sind Lambdas nur bei onCompletion/onTimeout/onError erlaubt.
#   2. Über jeder Klasse und jeder Methode steht ein Kommentar.
#   3. Keine .env im Repository.
#   4. Nur für Ordner mit TypeScript (web-ui, Spezifikation 5.8): ein Kommentar über jeder
#      Funktion und Komponente, keine Ketten wie .filter().map(), kein .reduce, kein
#      dangerouslySetInnerHTML, kein node_modules im Repository. Für web-ui gelten die
#      Regeln 1 und 2 (Java) nicht, sie laufen nur in Ordnern mit Java-Dateien.
#
# Aufruf:   scripts/check-code-rules.sh                       batch-writer/ mit der strengen Regel (wie bisher)
#           scripts/check-code-rules.sh chat-service           chat-service/ mit der Regel aus dem Auftrag (S8)
#           scripts/check-code-rules.sh <ordner> --strict      jeden Ordner mit der strengen Regel
#
# Das Skript ist eine Näherung mit regulären Ausdrücken, kein Java-Parser.
# Darum ist es bewusst streng: im Zweifel meldet es eine Stelle zu viel.
#
# Bekannte Grenzen bei TypeScript (auch hier reguläre Ausdrücke, kein Parser):
#   - Als Funktion gilt eine Zeile mit "function" oder mit "=>". Zeilen mit einem Funktionstyp
#     wie "onSend: (text: string) => void" und Zeilen, die mit "type" oder "interface" beginnen,
#     werden übersprungen. Methoden in Klassen und Objekten ohne "function" oder "=>" erkennt
#     die Prüfung nicht.
#   - Ein Kommentar zählt nur, wenn er in der Zeile DIREKT über der Funktion steht ("//", das
#     Ende eines Blockkommentars "*/" oder ein JSX-Kommentar "*/}"). Eine Leerzeile dazwischen
#     genügt nicht. Das ist streng: auch jede Pfeilfunktion in .map oder useEffect braucht einen.
#   - Eine Kette wird erkannt, wenn auf .filter/.map/.flatMap/.sort/.slice/.concat in derselben
#     Zeile ein weiterer Array-Aufruf folgt, oder wenn eine Zeile mit so einem Aufruf beginnt
#     (Kette über mehrere Zeilen). Ketten über Variablen hinweg, aber ohne Punkt, erkennt sie nicht.
#   - dangerouslySetInnerHTML wird überall gefunden, auch in einem Kommentar.
#   - Kommentare in Zeilen "Code // Kommentar" und Text in Zeichenketten werden nicht ausgewertet.
#
# Bekannte Grenze bei Java: ein Konstruktor ganz OHNE Modifizierer ("Name() {") sieht
# aus wie ein Methodenaufruf und wird nicht erkannt. Im batch-writer gibt es
# keinen, jeder Konstruktor dort ist public oder private.

set -u
cd "$(dirname "$0")/.."

# Ohne jedes Argument gilt wie bisher: batch-writer, streng. Sonst wählt man die Regel
# mit --strict AUSDRÜCKLICH, nicht über den Ordnernamen.
STRICT=0
DIRECTORY=""
for argument in "$@"; do
    if [ "$argument" = "--strict" ]; then
        STRICT=1
    else
        DIRECTORY="$argument"
    fi
done
if [ "$#" -eq 0 ]; then
    STRICT=1
fi
if [ -z "$DIRECTORY" ]; then
    DIRECTORY="batch-writer"
fi
FAILURES=0

# Was liegt im Ordner? Die Java-Regeln (1 und 2) laufen nur, wenn es Java-Dateien gibt, die
# TypeScript-Regeln (4) nur, wenn es TypeScript-Dateien gibt. Ein Ordner ohne beides wird wie
# bisher als Java-Ordner geprüft.
JAVA_COUNT=$(find "$DIRECTORY" -name '*.java' -not -path '*/target/*' 2>/dev/null | wc -l | tr -d ' ')
TYPESCRIPT_COUNT=$(find "$DIRECTORY" \( -name '*.ts' -o -name '*.tsx' \) -not -path '*/node_modules/*' -not -path '*/dist/*' 2>/dev/null | wc -l | tr -d ' ')
RUN_JAVA=0
if [ "$JAVA_COUNT" -gt 0 ] || [ "$TYPESCRIPT_COUNT" -eq 0 ]; then
    RUN_JAVA=1
fi

# Meldet ein bestandenes Kriterium.
pass() {
    echo "PASS  $1"
}

# Meldet ein verletztes Kriterium und merkt es sich für den Exit-Code.
fail() {
    echo "FAIL  $1"
    FAILURES=$((FAILURES + 1))
}

# Die Abschnitte 1 und 2 sind die Java-Regeln. Sie laufen nur, wenn RUN_JAVA gesetzt ist. Das "if"
# endet vor Abschnitt 3 und ist bewusst nicht eingerückt, damit der Java-Teil unverändert bleibt.
if [ "$RUN_JAVA" -eq 1 ]; then

# ------------------------------------------------------- 1. Streams und Lambdas

if [ "$STRICT" -eq 1 ]; then
    # Strenge Regel (batch-writer): das Wort "stream" kommt nirgends im Ordner vor, in keiner
    # Schreibweise und in keiner Dateiart. Das ist strenger als nötig, aber so lässt sich nichts übersehen.
    stream_hits=$(grep -rniI "stream" --exclude-dir=target "$DIRECTORY" 2>/dev/null)
    # Pfeil und Methodenreferenz sind die Zeichen von Lambdas.
    lambda_hits=$(grep -rnE -e '->' -e '::' --include='*.java' --exclude-dir=target "$DIRECTORY" 2>/dev/null)
else
    # Regel für alle anderen Ordner (chat-service, Szenario S8): verboten sind Streams, nicht das Wort.
    # In einem Dienst mit Server-Sent Events kommt "text/event-stream" legitim vor.
    stream_hits=$(grep -rnE -e '\.stream\(' -e 'parallelStream' -e 'java\.util\.stream' --include='*.java' --exclude-dir=target "$DIRECTORY" 2>/dev/null)
    # Lambdas sind nur an den drei Rückrufen des SseEmitter erlaubt (Spezifikation 7, Punkt 8).
    # Die Zeile muss mit dem Aufruf BEGINNEN, ein beliebiges Lambda in einer Zeile, die nur
    # irgendwo ".onError(" enthält, reicht nicht.
    all_lambda_hits=$(grep -rnE -e '->' -e '::' --include='*.java' --exclude-dir=target "$DIRECTORY" 2>/dev/null)
    lambda_hits=$(echo "$all_lambda_hits" | grep -vE '^[^:]+:[0-9]+:[[:space:]]*[A-Za-z_]+\.(onCompletion|onTimeout|onError)\(' | sed '/^$/d')
fi

if [ -z "$stream_hits" ]; then
    pass "Keine Streams in $DIRECTORY"
else
    fail "Streams gefunden:"
    echo "$stream_hits" | sed 's/^/        /'
fi

if [ -z "$lambda_hits" ]; then
    pass "Keine unerlaubten Lambdas und Methodenreferenzen in $DIRECTORY"
else
    fail "Lambda oder Methodenreferenz gefunden:"
    echo "$lambda_hits" | sed 's/^/        /'
fi

# ------------------------------------------------------- 2. Kommentare

# Sucht in einer Java-Datei jede Klasse, jedes Record und jede Methode, vor der kein
# Kommentar steht. Annotationen (@Test, @Override ...) zwischen Kommentar und
# Deklaration sind erlaubt. Gibt pro Fund eine Zeile "Datei:Zeile: Text" aus.
find_uncommented_declarations() {
    awk -v file="$1" '
        { lines[NR] = $0 }
        END {
            in_text_block = 0
            for (n = 1; n <= NR; n++) {
                line = lines[n]

                # Textblöcke (""" ... """) enthalten Daten, keine Deklarationen.
                quotes = gsub(/"""/, "&", line)
                if (in_text_block) {
                    if (quotes > 0) { in_text_block = 0 }
                    continue
                }
                if (quotes % 2 == 1) { in_text_block = 1; continue }

                if (!is_declaration(line)) { continue }

                # Von der Deklaration nach oben gehen, Annotationen überspringen.
                k = n - 1
                while (k >= 1 && lines[k] ~ /^[[:space:]]*@/) { k-- }
                previous = (k >= 1) ? lines[k] : ""
                has_comment = (previous ~ /\*\/[[:space:]]*$/) || (previous ~ /^[[:space:]]*\/\//)
                if (!has_comment) {
                    printf "%s:%d: %s\n", file, n, trim(lines[n])
                }
            }
        }

        function trim(text) { gsub(/^[[:space:]]+/, "", text); return text }

        # Ist die Zeile der Anfang einer Klasse, eines Records, einer Schnittstelle,
        # einer Aufzählung, einer Methode oder eines Konstruktors?
        function is_declaration(text) {
            modifiers = "((public|protected|private|static|final|abstract|synchronized)[[:space:]]+)"
            identifier = "[A-Za-z_][A-Za-z0-9_]*"
            type = "[A-Za-z_][A-Za-z0-9_<>,.?\\[\\]]*"

            # Klasse, Record, Schnittstelle, Aufzählung
            if (text ~ ("^[[:space:]]*" modifiers "*(class|record|interface|enum)[[:space:]]+" identifier)) { return 1 }

            # Mit mindestens einem Modifizierer: Methode oder Konstruktor
            if (text ~ ("^[[:space:]]*" modifiers "+(" type "[[:space:]]+)?" identifier "\\(")) { return 1 }

            # Ohne Modifizierer: Rückgabetyp und Name, etwa "void test() {"
            if (text ~ ("^[[:space:]]*" type "[[:space:]]+" identifier "\\(")) {
                split(text, parts, /[[:space:]]+/)
                first = parts[1] == "" ? parts[2] : parts[1]
                if (first ~ /^(return|throw|new|else|assert|case|yield|package|import)$/) { return 0 }
                return 1
            }
            return 0
        }
    ' "$1"
}

uncommented=""
java_files=$(find "$DIRECTORY" -name '*.java' -not -path '*/target/*' | sort)
for java_file in $java_files; do
    found=$(find_uncommented_declarations "$java_file")
    if [ -n "$found" ]; then
        uncommented="$uncommented$found"$'\n'
    fi
done

if [ -z "$uncommented" ]; then
    count=$(echo "$java_files" | wc -l | tr -d ' ')
    pass "Über jeder Klasse und jeder Methode steht ein Kommentar ($count Dateien geprüft)"
else
    fail "Klasse oder Methode ohne Kommentar:"
    echo "$uncommented" | sed '/^$/d' | sed 's/^/        /'
fi

fi

# ------------------------------------------------------- 3. TypeScript (web-ui)

# Die Regeln aus Spezifikation 5.8 für TypeScript. Sie laufen nur in Ordnern mit
# TypeScript-Dateien (web-ui). Die Näherung und ihre Grenzen stehen im Kopf der Datei.
if [ "$TYPESCRIPT_COUNT" -gt 0 ]; then

    typescript_files=$(find "$DIRECTORY" \( -name '*.ts' -o -name '*.tsx' \) -not -path '*/node_modules/*' -not -path '*/dist/*' | sort)

    # Sucht in einer TypeScript-Datei jede Funktion und Komponente, über der kein Kommentar
    # steht. Als Funktion gilt eine Zeile mit "function" oder mit "=>". Gibt pro Fund eine
    # Zeile "Datei:Zeile: Text" aus.
    find_uncommented_functions() {
        awk -v file="$1" '
            { lines[NR] = $0 }
            END {
                in_block_comment = 0
                for (n = 1; n <= NR; n++) {
                    line = lines[n]

                    # Zeilen mitten in einem Blockkommentar enthalten Text, keinen Code.
                    if (in_block_comment) {
                        if (line ~ /\*\//) { in_block_comment = 0 }
                        continue
                    }
                    if (line ~ /^[[:space:]]*\/\*/) {
                        if (line !~ /\*\//) { in_block_comment = 1 }
                        continue
                    }
                    if (line ~ /^[[:space:]]*(\/\/|\*)/) { continue }

                    if (!is_function(line)) { continue }

                    # Der Kommentar muss in der Zeile direkt darüber enden: "//", "*/" oder "*/}".
                    previous = (n > 1) ? lines[n - 1] : ""
                    has_comment = (previous ~ /\*\/\}?[[:space:]]*$/) || (previous ~ /^[[:space:]]*\/\//)
                    if (!has_comment) {
                        printf "%s:%d: %s\n", file, n, trim(line)
                    }
                }
            }

            function trim(text) { gsub(/^[[:space:]]+/, "", text); return text }

            # Ist die Zeile der Anfang einer Funktion, Komponente oder Pfeilfunktion?
            function is_function(text) {
                # Typen beschreiben Funktionen nur, sie sind keine.
                if (text ~ /^[[:space:]]*(export[[:space:]]+)?(type|interface)[[:space:]]/) { return 0 }
                if (text ~ /(^|[^A-Za-z0-9_])function[[:space:]*(]/) { return 1 }
                if (text ~ /=>/) {
                    # "onSend: (text: string) => void;" ist ein Funktionstyp: nach dem Pfeil
                    # steht nur ein Typname, kein Rumpf.
                    if (text ~ /:[[:space:]]*\(.*\)[[:space:]]*=>[[:space:]]*[A-Za-z_<>.|\[\] ]+[;,]?[[:space:]]*$/) { return 0 }
                    return 1
                }
                return 0
            }
        ' "$1"
    }

    # Sucht Ketten von Array-Aufrufen wie .filter(...).map(...), in einer Zeile oder über
    # mehrere Zeilen (eine Zeile beginnt mit dem nächsten Aufruf). Gibt "Datei:Zeile: Text" aus.
    find_call_chains() {
        awk -v file="$1" '
            {
                line = $0
                if (line ~ /^[[:space:]]*(\/\/|\*|\/\*)/) { next }
                same_line = "\\.(filter|map|flatMap|sort|slice|concat)\\(.*\\)[[:space:]]*\\.(filter|map|flatMap|forEach|reduce|sort|slice|concat|find|some|every)\\("
                next_line = "^[[:space:]]*\\.(filter|map|flatMap|forEach|reduce|sort|slice|concat|find|some|every)\\("
                if (line ~ same_line || line ~ next_line) {
                    text = line
                    gsub(/^[[:space:]]+/, "", text)
                    printf "%s:%d: %s\n", file, NR, text
                }
            }
        ' "$1"
    }

    # --- Kommentar über jeder Funktion und Komponente
    uncommented_functions=""
    for typescript_file in $typescript_files; do
        found=$(find_uncommented_functions "$typescript_file")
        if [ -n "$found" ]; then
            uncommented_functions="$uncommented_functions$found"$'\n'
        fi
    done
    if [ -z "$uncommented_functions" ]; then
        pass "Über jeder Funktion und Komponente steht ein Kommentar ($TYPESCRIPT_COUNT Dateien geprüft)"
    else
        fail "Funktion oder Komponente ohne Kommentar:"
        echo "$uncommented_functions" | sed '/^$/d' | sed 's/^/        /'
    fi

    # --- Keine Ketten
    call_chains=""
    for typescript_file in $typescript_files; do
        found=$(find_call_chains "$typescript_file")
        if [ -n "$found" ]; then
            call_chains="$call_chains$found"$'\n'
        fi
    done
    if [ -z "$call_chains" ]; then
        pass "Keine Ketten wie .filter().map() in $DIRECTORY"
    else
        fail "Kette von Aufrufen gefunden (eine Schleife ist lesbarer):"
        echo "$call_chains" | sed '/^$/d' | sed 's/^/        /'
    fi

    # --- Kein .reduce
    reduce_hits=$(grep -rnE '\.reduce(Right)?\(' --include='*.ts' --include='*.tsx' --exclude-dir=node_modules --exclude-dir=dist "$DIRECTORY" 2>/dev/null)
    if [ -z "$reduce_hits" ]; then
        pass "Kein .reduce in $DIRECTORY"
    else
        fail ".reduce gefunden (eine for-Schleife ist lesbarer):"
        echo "$reduce_hits" | sed 's/^/        /'
    fi

    # --- Kein dangerouslySetInnerHTML (Spezifikation 5.6: fremder Text bleibt Text)
    html_hits=$(grep -rn 'dangerouslySetInnerHTML' --include='*.ts' --include='*.tsx' --exclude-dir=node_modules --exclude-dir=dist "$DIRECTORY" 2>/dev/null)
    if [ -z "$html_hits" ]; then
        pass "Kein dangerouslySetInnerHTML in $DIRECTORY"
    else
        fail "dangerouslySetInnerHTML gefunden:"
        echo "$html_hits" | sed 's/^/        /'
    fi

    # --- Kein node_modules im Repository (git ls-files zeigt nur, was Git verwaltet)
    tracked_node_modules=$(git ls-files | grep -E '(^|/)node_modules/' | head -3)
    if [ -z "$tracked_node_modules" ]; then
        pass "Kein node_modules im Repository"
    else
        fail "node_modules ist im Repository: $tracked_node_modules"
    fi
fi

# ------------------------------------------------------- 4. Keine .env im Repository

tracked_env=$(git ls-files | grep -E '(^|/)\.env$')
env_inside=$(find "$DIRECTORY" -name '.env' -not -path '*/target/*' 2>/dev/null)
if [ -z "$tracked_env" ] && [ -z "$env_inside" ]; then
    pass "Keine .env im Repository"
else
    fail "Eine .env ist im Repository oder in $DIRECTORY: $tracked_env $env_inside"
fi

# ------------------------------------------------------- Ergebnis

echo
if [ "$FAILURES" -eq 0 ]; then
    echo "S8: alle Regeln eingehalten."
    exit 0
fi
echo "S8: $FAILURES Regel(n) verletzt."
exit 1
