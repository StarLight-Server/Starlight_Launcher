// SPDX-License-Identifier: GPL-3.0-only

//! Check the two Windows installers against the same public key as the updater.

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use minisign_verify::{PublicKey, Signature};
use std::error::Error;
use std::path::PathBuf;
use std::{env, fs};

fn decode(value: &str) -> Result<String, Box<dyn Error>> {
    Ok(String::from_utf8(STANDARD.decode(value.trim())?)?)
}

fn main() -> Result<(), Box<dyn Error>> {
    let mut args = env::args_os().skip(1);
    let key = args.next().ok_or("missing Tauri updater public key")?;
    let public_key =
        PublicKey::decode(&decode(key.to_str().ok_or("invalid public key")?)?)?;
    let paths = args.map(PathBuf::from).collect::<Vec<_>>();
    let [modern, native] = paths.as_slice() else {
        return Err("expected modern and native installer paths".into());
    };
    if modern == native {
        return Err("expected distinct installer paths".into());
    }

    for installer in paths {
        let encoded =
            fs::read_to_string(installer.with_added_extension("sig"))?;
        let signature = Signature::decode(&decode(&encoded)?)?;
        public_key
            .verify(&fs::read(&installer)?, &signature, true)
            .map_err(|error| format!("{}: {error}", installer.display()))?;
        println!("Verified {}", installer.display());
    }
    Ok(())
}
