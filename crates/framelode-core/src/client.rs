//! Pedido e resposta pelo canal do serviço, usado pelo app e pelo HUD.

use crate::{ServiceRequest, ServiceResponse, PIPE_NAME};
use std::{fs::OpenOptions, io::{self, Read, Write}, thread::sleep, time::Duration};

const ERROR_PIPE_BUSY: i32 = 231;
const MAX_RESPONSE: usize = 1_048_576;

/// Erro de E/S significa serviço desligado. `ServiceResponse::Error` é o serviço recusando.
pub fn call_service(request: &ServiceRequest) -> io::Result<ServiceResponse> {
    let invalid = |e: bincode::Error| io::Error::new(io::ErrorKind::InvalidData, e);
    let mut tries = 0;
    let mut pipe = loop {
        match OpenOptions::new().read(true).write(true).open(PIPE_NAME) {
            // Todas as instâncias atendendo alguém: não é o mesmo que serviço desligado.
            Err(e) if e.raw_os_error() == Some(ERROR_PIPE_BUSY) && tries < 25 => {
                tries += 1;
                sleep(Duration::from_millis(20));
            }
            other => break other?,
        }
    };
    let body = bincode::serialize(request).map_err(invalid)?;
    pipe.write_all(&(body.len() as u32).to_le_bytes())?;
    pipe.write_all(&body)?;

    let mut len = [0u8; 4];
    pipe.read_exact(&mut len)?;
    let len = u32::from_le_bytes(len) as usize;
    if len == 0 || len > MAX_RESPONSE {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "tamanho de resposta inválido"));
    }
    let mut body = vec![0u8; len];
    pipe.read_exact(&mut body)?;
    bincode::deserialize(&body).map_err(invalid)
}
