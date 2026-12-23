# A step that takes a while, so that a second person can try to plan during the apply.
resource "terraform_data" "slow" {
  provisioner "local-exec" {
    command = "sleep 25"
  }
}
