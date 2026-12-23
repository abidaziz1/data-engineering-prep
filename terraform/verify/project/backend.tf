terraform {
  backend "s3" {
    bucket       = "brewline-tfstate"
    key          = "lake/terraform.tfstate"
    region       = "eu-west-2"
    use_lockfile = true

    # Only for the emulator on this computer.
    access_key                  = "test"
    secret_key                  = "test"
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_requesting_account_id  = true
    use_path_style              = true
    endpoints                   = { s3 = "http://127.0.0.1:5000" }
  }
}
