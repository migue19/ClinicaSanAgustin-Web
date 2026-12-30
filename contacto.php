<?php
// Recibe el formulario de contacto y lo manda por correo a la clínica.
// No guarda los datos del paciente en el servidor.
declare(strict_types=1);

const DESTINO = 'clinicasanagustin29@gmail.com';
const MAX_POR_HORA = 40;

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function responder(int $codigo, bool $ok, string $error = ''): never
{
    http_response_code($codigo);
    echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $error], JSON_UNESCAPED_UNICODE);
    exit;
}

function campo(string $nombre, int $max, bool $multilinea = false): string
{
    $v = $_POST[$nombre] ?? '';
    if (!is_string($v) || !mb_check_encoding($v, 'UTF-8')) {
        return '';
    }
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    // Sin saltos de línea en campos de una línea: evita inyectar encabezados.
    $v = preg_replace($multilinea ? '/[^\P{C}\n]/u' : '/\p{C}+/u', ' ', $v) ?? '';
    return mb_substr(trim($v), 0, $max);
}

// Límite global para que un robot no sature el correo. Solo guarda horas de envío.
function bajoLimite(): bool
{
    $f = @fopen(sys_get_temp_dir() . '/sanagustin-form-' . md5(__DIR__) . '.json', 'c+');
    if (!$f || !flock($f, LOCK_EX)) {
        return true;
    }
    $horas = json_decode((string) stream_get_contents($f), true);
    $horas = array_values(array_filter(is_array($horas) ? $horas : [], fn($t) => $t > time() - 3600));
    $ok = count($horas) < MAX_POR_HORA;
    if ($ok) {
        $horas[] = time();
    }
    ftruncate($f, 0);
    rewind($f);
    fwrite($f, json_encode($horas));
    fclose($f);
    return $ok;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    responder(405, false, 'Método no permitido.');
}

$origen = parse_url($_SERVER['HTTP_ORIGIN'] ?? '', PHP_URL_HOST);
$sitio = parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST);
if (!$origen || $origen !== $sitio) {
    responder(403, false, 'Origen no permitido.');
}

// Campo trampa: una persona no lo ve; si viene lleno, es un robot.
if (campo('sitio_web', 200) !== '') {
    responder(400, false, 'Solicitud no válida.');
}

$nombre = campo('nombre', 100);
$telefono = campo('telefono', 40);
$motivo = campo('motivo', 80);
$mensaje = campo('mensaje', 3000, true);

if ($nombre === '' || strlen(preg_replace('/\D/', '', $telefono)) < 7) {
    responder(422, false, 'Revisa tu nombre y tu teléfono.');
}
if (!bajoLimite()) {
    responder(429, false, 'Hay demasiados envíos en este momento.');
}

mb_internal_encoding('UTF-8');
$asunto = mb_encode_mimeheader('Nueva solicitud desde la web — ' . $nombre, 'UTF-8', 'B', "\r\n");
$cuerpo = "Nombre: $nombre\n"
    . "Teléfono/WhatsApp: $telefono\n"
    . 'Motivo: ' . ($motivo !== '' ? $motivo : 'Sin especificar') . "\n\n"
    . "Mensaje:\n" . ($mensaje !== '' ? $mensaje : '(sin mensaje)') . "\n";

// Sin «From»: el remitente propio del servidor es el que Gmail acepta en Recibidos.
// El dominio no tiene correo y su DMARC rechaza los mensajes a su nombre.
$enviado = mail(DESTINO, $asunto, chunk_split(base64_encode($cuerpo)), [
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'base64',
]);

$enviado ? responder(200, true) : responder(502, false, 'No se pudo enviar el mensaje.');
