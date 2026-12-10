# Backend bauen

Diese Anleitung zeigt dir, was ein Backend erfüllen muss, damit die Web-UI in der Web-App die Auswertungen des Assistenten anzeigt. Massgebend ist die Proto-Datei. Das Python-Beispiel im Repository zeigt eine mögliche Umsetzung. Wie die Web-App die Web-UI einbaut, steht in [Einbauen](einbauen.md).

## Vertrag finden und Code erzeugen

Der Vertrag liegt an zwei Orten:

- im Repository unter `proto/rhein/data2ui/v1/data2ui.proto`
- im installierten Paket unter `node_modules/@rhein/syncfusion-data2ui/proto/rhein/data2ui/v1/data2ui.proto`

Lies zuerst die Kommentare in dieser Datei. Was dort steht, gilt. Was ein Backend darüber hinaus tut, darf die Web-UI nicht voraussetzen.

Im Repository erzeugt `npm run proto` den Code für beide Seiten. Der Befehl braucht die Pakete aus `npm install` und uv. Er führt `buf lint` und `buf generate` aus. `buf.gen.yaml` nennt drei Plugins. `protoc-gen-es` erzeugt TypeScript nach `projects/data2ui/src/gen`. `protoc-gen-py` und `protoc-gen-connectrpc` erzeugen Python nach `backend/src`. Diese zwei startet buf über `uv run --project backend`. Erzeugten Code änderst du nie von Hand.

Dein Backend muss nicht in Python geschrieben sein. Jede Sprache mit einer Implementierung von Protobuf und gRPC-Web eignet sich. Die Web-UI spricht nur gRPC-Web. Eine Connect-Bibliothek genügt darum nur, wenn sie auch gRPC-Web anbietet, wie `connectrpc` im Python-Beispiel. Für deine Sprache schreibst du ein eigenes `buf.gen.yaml` mit ihren Plugins.

## Die zwei Aufrufe

| Aufruf                            | Art                | Zweck                                                                                 |
| --------------------------------- | ------------------ | ------------------------------------------------------------------------------------- |
| `WatchCase(WatchCaseRequest)`     | Stream vom Backend | Liefert alles, was der Assistent der angemeldeten Person zu einem Case zeigt.         |
| `SubmitInput(SubmitInputRequest)` | eine Antwort       | Speichert eine Eingabe des Operators: einen Haken in `NextSteps` oder eine Bewertung. |

Beide Aufrufe liegen unter dem Pfad `/rhein.data2ui.v1.Data2UiService/`.

## Regeln zum Abhaken

Prüfe dein Backend gegen diese Liste. Sie fasst die Kommentare der Proto-Datei zusammen.

1. **Erste Antwort sofort.** `WatchCase` sendet als erste Nachricht den aktuellen Stand. Ein Case ohne Auswertung oder einer, den dein Backend noch nicht kennt, ist kein Fehler: Du sendest eine `CaseView` ohne Abschnitte. Antworte dafür nie mit `NOT_FOUND`: Danach fragt die Web-UI nicht mehr nach.
2. **Immer der ganze Stand.** Bei jeder Änderung sendest du die ganze neue `CaseView`. Zwischenstände darfst du auslassen. Die Web-UI zeichnet nur wenige Male je Sekunde.
3. **Lebenszeichen.** Ändert sich nichts, sendest du mindestens alle 30 Sekunden eine `WatchCaseResponse` ohne `view`. Nach 75 Sekunden Stille baut die Web-UI die Verbindung neu auf.
4. **Stream beenden.** Du darfst den Stream jederzeit beenden; die Web-UI verbindet sich dann neu. Ein Stream darf weder sein Token noch die Berechtigung überleben: Läuft das Token ab, beendest du ihn mit `UNAUTHENTICATED`, verliert die Person den Zugriff, mit `PERMISSION_DENIED`. Die Web-UI beendet ihn selbst, wenn der Operator den Case schliesst oder der Tab länger als 30 Sekunden im Hintergrund liegt.
5. **Stabile Kennungen.** `Section.id` ist innerhalb des Case eindeutig. Sie bleibt gleich, solange sich nur Werte ändern: So behält der Operator einen angefangenen Kommentar. Eine neue Auswertung bekommt neue Kennungen. `Step.id` ist innerhalb des Abschnitts eindeutig. Kennungen zeigt die Web-UI nie an und kürzt sie nie.
6. **Feedback je Person.** `Feedback` ist der einzige Abschnitt, der sich je nach Person unterscheidet. Jede Person bekommt nur ihre eigene Bewertung.
7. **Antwort erst nach dem Speichern.** `SubmitInput` antwortet, wenn die Eingabe gespeichert ist. Die Antwort ist leer. Den neuen Stand bekommen alle, die den Case offen haben, über `WatchCase`.
8. **Zweimal wirkt wie einmal.** Nach 10 Sekunden ohne Antwort gibt die Web-UI auf. Der Operator kann dieselbe Eingabe dann nochmals senden. Ist ein Schritt schon im gewünschten Zustand, ändert sich nichts, auch nicht, wer ihn erledigt hat. Eine `FeedbackInput` ersetzt die bisherige Bewertung dieser Person.
9. **Daten, kein Layout.** Texte sind reiner Text und erscheinen nie als HTML. Zeitpunkte sind absolut (UTC). Die Web-UI zeigt sie in der Zeitzone des Operators. Die Reihenfolge der Arten bestimmt das Frontend. Mehrere Abschnitte derselben Art bleiben in deiner Reihenfolge.
10. **Umfang einhalten.** Eine Nachricht hat höchstens 4 MiB, eine Kennung höchstens 100 Zeichen. Grössere Nachrichten weist die Web-UI ab. Sie meldet dann «Der Assistent hat mehr Daten geschickt als erlaubt. Neuer Versuch läuft.» und versucht es nach rund 15 Sekunden erneut. Sie zeigt höchstens 20 Abschnitte, 200 Einträge je Liste und 5000 Zeichen je Text, solange die Web-App nichts anderes einstellt. Den Rest schneidet die Web-UI ab: bei Messwerten und im Verlauf die ältesten Einträge, überall sonst die letzten. Mehr dazu steht in [Grenzen und Abstürze](grenzen.md).
11. **Sich selbst schützen.** Die Grenzen der Web-UI schützen nur den Browser. Dein Backend begrenzt Aufrufe und offene Streams selbst. Darüber antwortet es mit `RESOURCE_EXHAUSTED`.
12. **Grösse nur als Wunsch.** `CaseView.size` ist meist leer. Setzt du es, sendest du `name` und Pixel immer zusammen: Das Backend weiss nicht, was die Web-App erlaubt. Die Namen vereinbarst du mit der Web-App. Ein Name, den die Web-App nicht kennt, bewirkt nichts. Die Pixel liegen zwischen 200 und 4000. 0 heisst: in dieser Richtung das umgebende Element ausfüllen. Ein Wunsch wirkt, wenn er sich ändert. Ihn in jedem Stand zu wiederholen, schadet nicht. Die Web-UI nimmt höchstens sechs Änderungen je Minute an, solange die Web-App nichts anderes einstellt. Dazwischen merkt sich die Web-UI den neuesten Wunsch. Was die Web-App daraus macht, steht in [Grösse steuern](groesse.md).
13. **Vertrag nur erweitern.** Neue Felder und neue Arten von Abschnitten sind jederzeit möglich. Ältere Web-UIs überspringen sie. Feldnummern und Typen bestehender Felder ändern sich nie. Reicht das nicht, entsteht ein Paket `v2`. Wie ein Datentyp dazukommt, steht in [Datentyp ergänzen](datentyp.md).

## Fehlercodes

Diese Codes gelten für beide Aufrufe. Die rechte Spalte zeigt, was die Web-UI bei `WatchCase` tut.

| Code                 | Wann du ihn sendest                                | Was die Web-UI tut                                                                                                                                                                                                 |
| -------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `UNAUTHENTICATED`    | Das Token fehlt oder ist abgelaufen.               | Hat der Stream schon einen Stand geliefert, verbindet sie sich still mit einem neuen Token neu. Sonst meldet sie «Die Anmeldung ist abgelaufen. Bitte neu anmelden.» und versucht es nach rund 15 Sekunden erneut. |
| `PERMISSION_DENIED`  | Die Person darf diesen Case nicht sehen.           | Sie leert die Anzeige und meldet «Für diesen Case fehlt dir die Berechtigung.» Kein neuer Versuch.                                                                                                                 |
| `INVALID_ARGUMENT`   | Die Anfrage ist ungültig, etwa eine leere Case-ID. | Sie leert die Anzeige und meldet «Zu diesem Case kann der Assistent nichts anzeigen.» Kein neuer Versuch.                                                                                                          |
| `RESOURCE_EXHAUSTED` | Es kommen zu viele Aufrufe.                        | Sie meldet «Der Assistent ist gerade überlastet. Neuer Versuch läuft.» Der neue Versuch folgt nach rund 15 Sekunden.                                                                                               |
| `UNAVAILABLE`        | Das Backend ist vorübergehend gestört.             | Sie meldet «Keine Verbindung zum Assistenten. Neuer Versuch läuft.» und versucht es nach rund 1 Sekunde erneut. Der Abstand verdoppelt sich bis 15 Sekunden.                                                       |

Dazu gilt bei `WatchCase`:

- `NOT_FOUND` und `UNIMPLEMENTED` behandelt die Web-UI wie `INVALID_ARGUMENT`. Für einen Case ohne Auswertung sendest du darum nie `NOT_FOUND`, sondern die leere `CaseView`.
- Jeden anderen Code behandelt sie wie `UNAVAILABLE`.
- Solange sie es erneut versucht, bleibt der letzte Stand sichtbar.
- Hat ein Stream schon einen Stand geliefert und endet er ohne Fehler oder mit `UNAVAILABLE`, ist der erste neue Versuch still. Die Meldung «Keine Verbindung zum Assistenten. Neuer Versuch läuft.» erscheint, wenn auch er scheitert.

Bei `SubmitInput` wiederholt die Web-UI nichts von sich aus. Der Operator liest eine Meldung, und ein gesetzter Haken springt zurück. Ein neues Token holt sie beim nächsten Versuch des Operators.

| Code                  | Wann du ihn sendest                                                                                               | Was der Operator liest                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `INVALID_ARGUMENT`    | Die Eingabe fehlt oder liegt ausserhalb des erlaubten Bereichs: `stars` 1 bis 5, `comment` höchstens 500 Zeichen. | «Nicht gespeichert. Bitte nochmals versuchen.» |
| `FAILED_PRECONDITION` | Abschnitt oder Schritt gibt es nicht mehr. Die Auswertung ist inzwischen neuer.                                   | «Nicht gespeichert. Bitte nochmals versuchen.» |
| `RESOURCE_EXHAUSTED`  | Die Person sendet zu viele Eingaben.                                                                              | «Zu viele Eingaben. Bitte kurz warten.»        |
| jeder andere Code     | Auch: keine Antwort nach 10 Sekunden.                                                                             | «Nicht gespeichert. Bitte nochmals versuchen.» |

## Transport und Anmeldung

- Der Transport ist gRPC-Web, binär (`application/grpc-web+proto`).
- Am besten läuft der Weg bis zum Browser über HTTP/2. Über HTTP/1.1 hält ein Browser höchstens sechs Verbindungen je Host offen. Jeder sichtbare Case belegt eine davon, und jede Eingabe braucht kurz eine weitere: Mehr als fünf sichtbare Cases gehen so nicht. Ein eigener Hostname für das Backend hebt diese Grenze nicht auf; er verhindert nur, dass die Streams die übrigen Anfragen der Web-App aufhalten.
- Die Web-UI sendet bei jedem Aufruf `authorization: Bearer <Token>`. Das Token fragt sie vor jedem Aufruf neu bei der Web-App ab (`accessToken`, siehe [Einbauen](einbauen.md)). Liefert die Web-App keines, fehlt der Header.
- Dein Backend prüft das Token. Es bestimmt daraus, wer anfragt und ob diese Person den Case sehen darf. Das gilt beim Lesen genauso wie beim Schreiben.
- Die Person steht darum nie in den Nachrichten.
- Liegt das Backend auf einem anderen Host als die Web-App, lässt es deren Herkunft per CORS zu. Die Web-UI sendet `POST` mit den Headern `content-type`, `authorization`, `x-grpc-web` und `x-user-agent`, bei `SubmitInput` auch `grpc-timeout`. Dazu kommen Header, die die Web-App mit eigenen `interceptors` setzt. Lesen muss die Web-UI die Antwort-Header `grpc-status`, `grpc-message` und `grpc-status-details-bin`.

## Das Python-Beispiel

Das Beispiel liegt in `backend/`. Es braucht Python ab 3.12 und uv. Es nutzt `connectrpc` 0.13, `protobuf-py` 0.7 und `uvicorn`. `protobuf-py` importierst du als `protobuf`. Es ist nicht das Paket `protobuf` von Google. Der Server ist eine ASGI-App und spricht gRPC-Web selbst. Ein Proxy wie Envoy ist nicht nötig.

| Datei in `backend/src/data2ui_backend/` | Inhalt                                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| `server.py`                             | `Data2UiBackend` mit `watch_case` und `submit_input`, dazu `current_person` und `may_see` |
| `store.py`                              | `CaseStore`: der Stand je Case, die Bewertung je Person, das Warten auf Änderungen        |
| `limit.py`                              | `PerMinute`: begrenzt die Eingaben je Person                                              |
| `demo.py`, `samples/`                   | erfundene Auswertungen; sie ersetzen den Assistenten                                      |
| `web.py`, `container.py`                | liefern im Container auch die gebaute Demo aus                                            |

`backend/tests/test_server.py` prüft, was der Vertrag verspricht: die Fehler, die Grenzen und das Lebenszeichen. `npm run test:backend` führt alle Tests in `backend/tests` aus.

Beide Aufrufe beginnen in `server.py` mit `_admit`. `_admit` liest die Person mit `current_person`. Fehlt eine Kennung oder hat sie mehr als 100 Zeichen, antwortet es mit `INVALID_ARGUMENT`. Erlaubt `may_see` den Case nicht, antwortet es mit `PERMISSION_DENIED`. Danach zählt `watch_case` die offenen Streams der Person und reicht jeden Stand weiter:

```py
    async def watch_case(
        self, request: WatchCaseRequest, ctx: RequestContext
    ) -> AsyncIterator[WatchCaseResponse]:
        person = self._admit(ctx, request.case_id)
        if self._streams[person] >= STREAMS_PER_PERSON:
            raise ConnectError(Code.RESOURCE_EXHAUSTED, "Zu viele offene Cases")
        self._streams[person] += 1
        try:
            # Ohne Änderung kommt `None`: Daraus wird die leere Nachricht, das Lebenszeichen.
            async for view in self._store.watch(request.case_id, person, KEEPALIVE_SECONDS):
                yield WatchCaseResponse(view=view)
        finally:
            self._streams[person] -= 1
            if not self._streams[person]:
                del self._streams[person]
```

`CaseStore.watch` liefert zuerst den aktuellen Stand, danach jeden neuen. Wer langsam liest, überspringt Zwischenstände. Ändert sich 30 Sekunden lang nichts, liefert es `None`.

`set_step` in `store.py` zeigt, wie dieselbe Eingabe zweimal wie einmal wirkt:

```py
    def set_step(
        self, case_id: str, section_id: str, step_id: str, done: bool, person: str
    ) -> None:
        def change(view: CaseView) -> None:
            steps = _content(view, section_id, NextSteps).steps
            step = next((s for s in steps if s.id == step_id), None)
            if step is None:
                raise InputRejectedError("Diesen Schritt gibt es nicht mehr")
            if step.done == done:
                # Dieselbe Eingabe nochmals: Wer es zuerst erledigt hat, bleibt stehen.
                return
            step.done = done
            step.done_by = person if done else ""
            step.done_at = Timestamp.now() if done else None

        self.update(case_id, change)
```

`update` kopiert den Stand, wendet die Änderung an und ruft `save` auf. `save` weckt alle Streams, die auf diesen Case warten. Fehlt der Abschnitt, löst `_content` einen `InputRejectedError` aus. `submit_input` macht daraus `FAILED_PRECONDITION`.

## Was das Beispiel nicht tut

Das Beispiel ist kein Backend für die Produktion. Diese Punkte löst du selbst:

| Thema        | Im Beispiel                                                                                                                                                                                   | Im echten Backend                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Anmeldung    | `current_person` prüft kein Token und liefert immer denselben Namen.                                                                                                                          | Du prüfst das Token aus `authorization` und liest die Person daraus. Sonst sendest du `UNAUTHENTICATED`. |
| Berechtigung | `may_see` liefert immer `True`.                                                                                                                                                               | Du prüfst die Berechtigung dieser Person für diesen Case.                                                |
| Auswertungen | `demo.py` und `samples/` erfinden sie.                                                                                                                                                        | Wer die Auswertungen des Assistenten empfängt, ruft `store.save(view)` auf.                              |
| Speicher     | Alles liegt im Arbeitsspeicher eines Prozesses.                                                                                                                                               | Mit mehreren Prozessen braucht es einen gemeinsamen Speicher, der Änderungen an alle weitermeldet.       |
| Grenzen      | 60 Eingaben je Minute und 20 offene Streams je Person (`INPUTS_PER_MINUTE`, `STREAMS_PER_PERSON`). Die Grösse einer Nachricht prüft es nicht.                                                 | Du legst eigene Werte fest und hältst die 4 MiB ein.                                                     |
| Transport    | Mit `npm run backend` gestartet spricht es HTTP/1.1. Ein Browser hält dann höchstens sechs Verbindungen offen. Mit Eingaben reicht das für fünf sichtbare Panels. CORS-Header setzt es nicht. | Du brauchst HTTP/2 bis zum Browser. Mit eigenem Hostnamen setzt du die CORS-Header.                      |

## Dein Backend mit der Demo ausprobieren

`npm run dev` startet das Python-Beispiel auf Port 5090 und die Demo auf `http://localhost:4320`. Die Demo erreicht das Backend über den Proxy ihres Entwicklungsservers. `proxy.conf.json` leitet den Pfad `/rhein.data2ui.v1.Data2UiService` an das `target` `http://localhost:5090` weiter. So richtest du die Demo auf dein Backend:

1. Starte dein Backend. Es bietet den Service direkt unter `/rhein.data2ui.v1.Data2UiService` an, ohne Pfad davor.
2. Trage seine Adresse in `proxy.conf.json` als `target` ein.
3. Starte nur die Demo mit `npm run start`. Das Python-Beispiel aus `npm run dev` brauchst du jetzt nicht.
4. Öffne `http://localhost:4320/beispiele/panel`.

Beachte dabei:

- Die Demo fragt feste Case-IDs ab: `DEMO-2001` bis `DEMO-2004`, `DEMO-GROESSE` und `DEMO-FLUT`. Hat dein Backend zu einer davon keine Auswertung und hält es Regel 1 ein, zeigt die Demo «Zu diesem Case gibt es noch keine Auswertung.» Eigene Case-IDs trägst du in `src/app/samples/panel.ts` ein.
- Die Demo sendet kein Token. `src/app/app.config.ts` setzt nur `baseUrl`. Prüft dein Backend das Token, ergänzt du dort `accessToken`, wie in [Einbauen](einbauen.md) beschrieben.
- Zum Vergleich startest du das Python-Beispiel allein mit `npm run backend`.
