import { useMemo, useRef, useState } from 'react';
import { Eraser, Hammer, Loader2, Play } from 'lucide-react';
import { toast } from 'sonner';
import { BankLangEditor } from '@/components/compiler/BankLangEditor';
import { CodePanel } from '@/components/compiler/CodePanel';
import { ErrorsPanel } from '@/components/compiler/ErrorsPanel';
import { HistoryCard } from '@/components/compiler/HistoryCard';
import { OptimizationPanel } from '@/components/compiler/OptimizationPanel';
import { ParseTreePanel } from '@/components/compiler/ParseTreePanel';
import { ResultPanel } from '@/components/compiler/ResultPanel';
import { SymbolTablePanel } from '@/components/compiler/SymbolTablePanel';
import { TokensPanel } from '@/components/compiler/TokensPanel';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { CustomerPicker } from '@/components/common/CustomerPicker';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { compileProgram, executeProgram, getExamples, getRun } from '@/services/compiler';
import { buildMarkers, fromCompileResponse, fromHistoryRun, programCreatesAccounts, summarizeStatus } from '@/utils/compiler';
import { getErrorMessage } from '@/utils/errors';

const DEFAULT_SOURCE = `// BankLang: write a program, then press Compile (Ctrl+Enter).
// Open the "Load an example" list to start from a ready-made program.
balance ACC101;
`;

export default function Compiler() {
  const { user } = useAuth();
  const isTeller = user.role === 'TELLER';
  const editorRef = useRef(null);

  const [source, setSource] = useState(DEFAULT_SOURCE);
  const [run, setRun] = useState(null); // the last compile / run / opened history entry
  const [busy, setBusy] = useState(null); // "compile" | "run" | null
  const [tab, setTab] = useState('tokens');
  const [owner, setOwner] = useState(null); // customer who will own accounts the program creates
  const [confirmRun, setConfirmRun] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);

  const examples = useFetch((signal) => getExamples(signal), []);
  const exampleList = examples.data ?? [];
  const selectedExample = exampleList.find((example) => example.source === source) ?? null;

  const stale = run !== null && run.source !== source; // the code changed after the last compile
  const createsAccounts = programCreatesAccounts(source);
  const status = summarizeStatus(run, stale, busy);
  const markers = useMemo(() => (run && !stale ? buildMarkers(run.errors, run.warnings, source) : []), [run, stale, source]);

  const hasCode = source.trim().length > 0;
  const needsOwner = createsAccounts && !owner;
  const canRun = isTeller && hasCode && !busy && !needsOwner;
  const runHint = !isTeller ? 'Only bank tellers can run programs. You can compile and inspect them.' : needsOwner ? 'Choose who will own the new accounts to run this program.' : null;

  function loadExample(id) {
    const example = exampleList.find((item) => item.id === id);
    if (!example) return;
    setSource(example.source);
    setRun(null);
    setOwner(null);
    setTab('tokens');
  }

  function clearAll() {
    setSource('');
    setRun(null);
    setOwner(null);
    editorRef.current?.focus();
  }

  async function handleCompile() {
    if (busy) return;
    if (!hasCode) {
      toast.error('Write a program first.');
      return;
    }
    setBusy('compile');
    try {
      const next = fromCompileResponse(await compileProgram(source), source);
      setRun(next);
      if (!next.success) setTab('errors');
      else if (tab === 'errors' && next.warnings.length === 0) setTab('tokens');
      setHistoryKey((key) => key + 1);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not compile the program.'));
    } finally {
      setBusy(null);
    }
  }

  function requestRun() {
    if (canRun) setConfirmRun(true);
    else if (runHint) toast.message(runHint);
  }

  // Called by the confirmation dialog. If it throws, the dialog stays open and shows the message.
  async function doRun() {
    setBusy('run');
    try {
      const next = fromCompileResponse(await executeProgram(source, createsAccounts ? owner?.id : undefined), source);
      setRun(next);
      setTab(next.success ? 'result' : 'errors');
      setHistoryKey((key) => key + 1);
      const outcome = next.execution?.status;
      if (outcome === 'EXECUTED') toast.success('Program executed');
      else if (outcome === 'ROLLED_BACK') toast.error('The program failed and was rolled back. Nothing was changed.');
      else toast.warning('The program has errors and was not executed.');
    } finally {
      setBusy(null);
    }
  }

  async function openFromHistory(id) {
    try {
      const next = fromHistoryRun(await getRun(id));
      setSource(next.source);
      setRun(next);
      setOwner(null);
      setTab(next.execution ? 'result' : next.success ? 'tokens' : 'errors');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not open that run.'));
    }
  }

  const errorCount = run ? run.errors.length + run.warnings.length : 0;
  const lineCount = source.split('\n').length;

  return (
    <>
      <PageHeader
        title="BankLang compiler"
        description="Write a program, inspect what each compiler phase does with it, and run it on the bank's real rules."
        actions={
          <Badge variant={status.tone} className="px-3 py-1 text-sm">
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {status.label}
          </Badge>
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        {/* ---- editor ---- */}
        <Card className="flex flex-col overflow-hidden">
          <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="sm:w-72">
              <Label htmlFor="example-select" className="sr-only">
                Load an example program
              </Label>
              <Select id="example-select" value={selectedExample?.id ?? ''} onChange={(event) => loadExample(event.target.value)} disabled={!examples.data}>
                <option value="">{examples.loading ? 'Loading examples…' : 'Load an example…'}</option>
                <optgroup label="Programs that work">
                  {exampleList.filter((e) => e.category === 'valid').map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Programs with errors">
                  {exampleList.filter((e) => e.category === 'error').map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </optgroup>
              </Select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={clearAll} disabled={Boolean(busy) || (!hasCode && !run)}>
                <Eraser className="h-4 w-4" aria-hidden="true" />
                Clear
              </Button>
              <Button variant="outline" onClick={handleCompile} loading={busy === 'compile'} disabled={Boolean(busy) || !hasCode} title="Compile (Ctrl+Enter)">
                {busy !== 'compile' && <Hammer className="h-4 w-4" aria-hidden="true" />}
                Compile
              </Button>
              <Button onClick={requestRun} loading={busy === 'run'} disabled={!canRun} title={runHint || 'Run (Ctrl+Shift+Enter)'}>
                {busy !== 'run' && <Play className="h-4 w-4" aria-hidden="true" />}
                Run
              </Button>
            </div>
          </div>

          {selectedExample && <p className="border-b bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground">{selectedExample.description}</p>}

          <div className="h-[26rem]">
            <BankLangEditor ref={editorRef} value={source} onChange={setSource} markers={markers} onCompile={handleCompile} onRun={requestRun} />
          </div>

          <div className="space-y-3 border-t p-4">
            {isTeller && createsAccounts && (
              <div className="space-y-2">
                <Label htmlFor="owner-search">Owner of the new accounts</Label>
                <CustomerPicker inputId="owner-search" value={owner} onChange={setOwner} />
              </div>
            )}
            {runHint && <p className="text-sm text-muted-foreground">{runHint}</p>}
            <p className="text-xs text-muted-foreground">
              {lineCount} line{lineCount === 1 ? '' : 's'} · {source.length} characters · Ctrl+Enter compiles, Ctrl+Shift+Enter runs · Ctrl+M lets the Tab key move focus out of the editor
            </p>
          </div>
        </Card>

        {/* ---- one tab per compiler phase ---- */}
        <Card className="p-4 sm:p-5">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList aria-label="Compiler phases">
              <TabsTrigger value="tokens">Tokens{run ? ` (${run.tokens.length})` : ''}</TabsTrigger>
              <TabsTrigger value="tree">Parse tree</TabsTrigger>
              <TabsTrigger value="symbols">Symbols</TabsTrigger>
              <TabsTrigger value="errors">
                Errors
                {run && errorCount > 0 && <Badge variant={run.errors.length > 0 ? 'destructive' : 'warning'}>{errorCount}</Badge>}
              </TabsTrigger>
              <TabsTrigger value="tac">TAC</TabsTrigger>
              <TabsTrigger value="optimized">Optimized</TabsTrigger>
              <TabsTrigger value="target">Target code</TabsTrigger>
              <TabsTrigger value="result">Result</TabsTrigger>
            </TabsList>

            {stale && (
              <p className="mt-3 rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-sm">
                You changed the program after this was compiled. Compile again to refresh the results.
              </p>
            )}

            <TabsContent value="tokens">
              <TokensPanel run={run} />
            </TabsContent>
            <TabsContent value="tree">
              <ParseTreePanel run={run} />
            </TabsContent>
            <TabsContent value="symbols">
              <SymbolTablePanel run={run} />
            </TabsContent>
            <TabsContent value="errors">
              <ErrorsPanel run={run} onJump={(line, column) => editorRef.current?.goTo(line, column)} />
            </TabsContent>
            <TabsContent value="tac">
              <CodePanel
                run={run}
                text={run?.tac}
                what="three-address code"
                label="Three-address code"
                intro="Every statement becomes simple instructions with at most three parts, such as t1 = balance[ACC101] + 2000."
              />
            </TabsContent>
            <TabsContent value="optimized">
              <OptimizationPanel run={run} />
            </TabsContent>
            <TabsContent value="target">
              <CodePanel
                run={run}
                text={run?.targetCode}
                what="target code"
                label="Target code"
                intro="Register-machine instructions generated from the optimized code."
                note="This is a simulated target architecture, shown to illustrate code generation. It is not machine code and it is never executed. A run goes through the bank's own transaction rules instead."
              />
            </TabsContent>
            <TabsContent value="result">
              <ResultPanel run={run} />
            </TabsContent>
          </Tabs>
        </Card>
      </div>

      <div className="mt-8">
        <HistoryCard refreshKey={historyKey} showUser={user.role === 'ADMIN'} onOpen={openFromHistory} />
      </div>

      <ConfirmDialog
        open={confirmRun}
        onOpenChange={setConfirmRun}
        title="Run this program?"
        description="The statements run in order inside one transaction. If any statement fails, every change is undone. Successful runs change real balances and cannot be edited afterwards."
        confirmLabel="Run program"
        onConfirm={doRun}
      >
        <pre className="max-h-48 overflow-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs leading-5" aria-label="Program to run">
          {source.trim()}
        </pre>
        {createsAccounts && owner && (
          <p className="text-sm text-muted-foreground">
            New accounts will belong to <strong className="text-foreground">{owner.fullName}</strong> ({owner.customerNumber}).
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
