param([Parameter(Mandatory)][string] $Manifest)

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]

# Windows PowerShell needs the WinRT-to-Task bridge for the synthesis result.
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and
    $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
$streamTask = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
$tasks = Get-Content -LiteralPath $Manifest -Raw -Encoding UTF8 | ConvertFrom-Json
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer

try {
    $voices = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
    $voice = $voices | Where-Object { $_.Id -match 'enIN_Heera' } | Select-Object -First 1
    if (-not $voice) {
        $voice = $voices | Where-Object { $_.Language -like 'en-*' } | Select-Object -First 1
    }
    if (-not $voice) { throw 'Install an English Windows text-to-speech voice to render the narration.' }
    $synth.Voice = $voice
    Write-Output ('Narration voice: ' + $voice.DisplayName)

    foreach ($cue in $tasks) {
        $operation = $synth.SynthesizeTextToStreamAsync($cue.text)
        $task = $streamTask.Invoke($null, @($operation))
        $stream = $task.GetAwaiter().GetResult()
        try {
            $inputStream = $stream.GetInputStreamAt(0)
            $readStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($inputStream)
            try {
                $file = [System.IO.File]::Create($cue.path)
                try { $readStream.CopyTo($file) } finally { $file.Dispose() }
            } finally {
                $readStream.Dispose()
            }
        } finally {
            $stream.Dispose()
        }
    }
} finally {
    $synth.Dispose()
}
